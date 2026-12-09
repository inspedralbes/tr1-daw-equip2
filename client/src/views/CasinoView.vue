<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@/components/ui/BaseButton.vue'
import PhaserCanvas from '@/components/PhaserCanvas.vue'
import PanelPresencia from '@/components/casino/PanelPresencia.vue'
import ContadorFichas from '@/components/casino/ContadorFichas.vue'
// import { iniciarSimulacion } from '@/services/simulacionZonas' // ⚠️ PROVISIONAL hasta MIG-05
import { actualizarEstado } from '@/services/socket'
import { eventBus } from '@/services/eventBus'
import { useVideoZona } from '@/composables/useVideoZona'
import PanelVideo from '@/components/casino/PanelVideo.vue'
import PanelChat from '@/components/casino/PanelChat.vue'
import PanelBlackjack from '@/components/casino/PanelBlackjack.vue'
import { useAvisosCasino } from '@/composables/useAvisosCasino'

const router = useRouter()
const errorSalida = ref('')
const { local, remots, dins, confirmada, error, sortir } = useVideoZona()

// Avisos de zona, llamada, mesa, casino y premios (JAN-11).
useAvisosCasino({ confirmada })

// Avisa al servidor de que el jugador abandona el casino.
async function sortirCasino() {
  errorSalida.value = ''

  try {
    const respuesta = await actualizarEstado('lobby')

    if (!respuesta.ok) {
      errorSalida.value = respuesta.error
      return
    }

    router.push({ name: 'resum' })
  } catch (error) {
    errorSalida.value = 'No s\'ha pogut contactar amb el servidor.'
    console.error('Error al sortir del casino:', error)
  }
}

// ── Pantalla completa del navegador ──
// Amaga les pestanyes i la barra d'adreces. Si el navegador no en té (iPhone), no surt el botó.
const potPantallaCompleta = document.fullscreenEnabled
const pantallaCompleta = ref(Boolean(document.fullscreenElement))

function actualitzarPantallaCompleta() {
  pantallaCompleta.value = Boolean(document.fullscreenElement)
}

async function alternarPantallaCompleta() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch (error) {
    console.error('No s\'ha pogut canviar la pantalla completa:', error)
  }
}

// Clicar el joc treu el cursor del xat i torna el teclat al joc.
// Cal fer-ho a mà: Phaser no deixa que el clic al canvas canviï el focus.
function tornarAlJoc() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}

// ── Què tapa el xat ──
// El xat és translúcid i va a sobre del joc, a la dreta. La escena ho necessita saber
// per deixar el jugador al mig de la part lliure (CasinoScene, 'joc:marge-dret').
const joc = ref(null)
const xat = ref(null)
let observador = null

function enviarMargeDret() {
  const rectJoc = joc.value?.getBoundingClientRect()
  const rectXat = xat.value?.$el?.getBoundingClientRect()
  if (!rectJoc || !rectXat) return

  // només compta si el xat està a sobre del joc i és alt (plegat o a sota, al mòbil, no tapa)
  const tapa = rectXat.height > rectJoc.height / 2 && rectXat.top < rectJoc.bottom
  eventBus.emit('joc:marge-dret', tapa ? Math.max(0, rectJoc.right - rectXat.left) : 0)
}

onMounted(() => {
  document.addEventListener('fullscreenchange', actualitzarPantallaCompleta)

  // ResizeObserver: avisa quan canvia la mida del joc o del xat (finestra, plegar el xat...)
  observador = new ResizeObserver(enviarMargeDret)
  observador.observe(joc.value)
  observador.observe(xat.value.$el)
  // la escena arrenca més tard que la vista: quan està preparada, li tornem a enviar
  eventBus.on('preparat', enviarMargeDret)
})

onUnmounted(() => {
  document.removeEventListener('fullscreenchange', actualitzarPantallaCompleta)
  observador?.disconnect()
  eventBus.off('preparat', enviarMargeDret)
  // si surts del casino en pantalla completa, la resta de pàgines tornen a la normal
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
})

// ⚠️ PROVISIONAL: datos simulados de zonas y fichas, solo en desarrollo (npm run dev).
// import.meta.env.DEV es false en el build de producción, así que allí no se ejecuta nunca.
/*
let pararSimulacion = null
onMounted(() => {
  if (import.meta.env.DEV) pararSimulacion = iniciarSimulacion()
})
onUnmounted(() => {
  pararSimulacion?.()
})
  */
</script>

<template>
  <div class="casino">
    <h1 class="sr-only">Casino</h1>

    <!-- El joc fa de fons: ocupa tota la pantalla i els panells suren a sobre -->
    <div
      ref="joc"
      class="casino__game"
      role="region"
      aria-label="Espai del casino"
      @pointerdown="tornarAlJoc"
    >
      <PhaserCanvas />
    </div>

    <!-- Esquerra: fitxes i botons, qui hi ha i com es juga -->
    <div class="casino__esquerra">
      <div class="casino__barra">
        <ContadorFichas />
        <div class="casino__accions">
          <button
            v-if="potPantallaCompleta"
            type="button"
            class="casino__icona"
            :aria-pressed="pantallaCompleta"
            :title="pantallaCompleta ? 'Surt de la pantalla completa' : 'Pantalla completa'"
            @click="alternarPantallaCompleta"
          >
            <span class="sr-only">Pantalla completa</span>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path v-if="pantallaCompleta" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
              <path v-else d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </svg>
          </button>
          <BaseButton variant="danger" @click="sortirCasino">Sortir</BaseButton>
        </div>
      </div>

      <p v-if="errorSalida" class="casino__error" role="alert">{{ errorSalida }}</p>
      <p v-if="error" class="casino__error" role="alert">{{ error }}</p>

      <PanelPresencia class="casino__presents" />

      <p class="casino__ajuda">
        <span><kbd>←↑↓→</kbd> o <kbd>WASD</kbd> moure't</span>
        <span><kbd>E</kbd> jugar a l'escurabutxaques</span>
        <span><kbd>Esc</kbd> o clic al joc: deixar el xat</span>
      </p>
    </div>

    <!-- Dalt al mig: la videotrucada, petita. El jugador sempre va al centre, així no el tapa -->
    <PanelVideo
      v-if="dins"
      :local="local"
      :remots="remots"
      class="casino__video"
      @sortir="sortir"
    />

    <!-- Baix al mig: el blackjack. Surt sol a la zona de les taules -->
    <PanelBlackjack class="casino__blackjack" />

    <!-- Dreta: el xat translúcid (JAN-07), es veu el joc a través -->
    <PanelChat ref="xat" class="casino__xat" />
  </div>
</template>

<style scoped>
/* Escenari: el joc a tota la pantalla i tres columnes de panells a sobre.
   esquerra: fitxes i presents · mig: lliure (vídeo a dalt) · dreta: xat */
.casino {
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(230px, 290px) minmax(0, 1fr) clamp(280px, 24vw, 360px);
  grid-template-rows: auto minmax(0, 1fr);
  gap: var(--space-3);
  padding: var(--space-3);
  overflow: hidden;
}

/* El canvas: Phaser (Scale.RESIZE) el fa de la mida d'aquest div */
.casino__game {
  position: absolute;
  inset: 0;
  background: var(--color-bg);
}

.casino__game :deep(canvas) {
  display: block;
}

/* Vinyeta: enfosqueix les vores perquè els panells es llegeixin millor */
.casino__game::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  box-shadow:
    inset 0 0 0 1px var(--color-gold-dark),
    inset 0 0 140px rgba(0, 0, 0, 0.55);
}

/* Els panells van per sobre del canvas (position + z-index).
   El modal de l'escurabutxaques té z-index 1000 i queda per sobre de tot. */
.casino__esquerra,
.casino__video,
.casino__blackjack,
.casino__xat {
  position: relative;
  z-index: 1;
}

.casino__esquerra {
  grid-column: 1;
  grid-row: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-height: 0;
  /* la columna és alta però buida a baix: els clics hi passen de llarg */
  pointer-events: none;
}

.casino__esquerra > * {
  pointer-events: auto;
}

.casino__barra {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.casino__accions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

/* Botó rodó amb una icona (pantalla completa) */
.casino__icona {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  padding: 0;
  background: var(--color-glass-strong);
  border: 1px solid var(--color-gold);
  border-radius: 50%;
  color: var(--color-gold-light);
  cursor: pointer;
  transition:
    background var(--transition-fast),
    transform var(--transition-fast);
}

.casino__icona:hover {
  background: var(--color-surface-raised);
  transform: scale(1.06);
}

.casino__icona svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.casino__error {
  margin: 0;
  padding: var(--space-2) var(--space-3);
  background: var(--color-glass-strong);
  border: 1px solid var(--color-red-light);
  border-radius: var(--radius-sm);
  color: var(--color-red-light);
  font-size: var(--font-size-sm);
}

/* Presents: si la llista és llarga fa scroll dins, no empeny la resta */
.casino__presents {
  flex: 0 1 auto;
  min-height: 0;
  overflow-y: auto;
}

/* Recordatori dels controls, a baix de tot */
.casino__ajuda {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: auto 0 0;
  padding: var(--space-2) var(--space-3);
  background: var(--color-glass);
  backdrop-filter: var(--blur-glass);
  border: 1px solid var(--color-border-gold);
  border-radius: var(--radius-md);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.casino__ajuda kbd {
  padding: 0 var(--space-1);
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border);
  border-bottom-width: 2px;
  border-radius: 4px;
  color: var(--color-gold-light);
  font-family: inherit;
}

.casino__video {
  grid-column: 2;
  grid-row: 1;
  justify-self: center;
  max-width: 100%;
}

/* Blackjack: targeta de vidre a baix al mig (el jugador va al centre, a sobre) */
.casino__blackjack {
  grid-column: 2;
  grid-row: 2;
  align-self: end;
  justify-self: center;
  width: min(440px, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: var(--space-3) var(--space-4);
  background: var(--color-glass-strong);
  backdrop-filter: var(--blur-glass);
  border: 1px solid var(--color-border-gold);
  border-radius: var(--radius-md);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
}

.casino__blackjack :deep(h2) {
  margin: 0 0 var(--space-2);
  font-size: var(--font-size-md);
}

/* Xat obert: tota l'alçada de la dreta. Plegat: només la capçalera. */
.casino__xat {
  grid-column: 3;
  grid-row: 1 / -1;
  height: 100%;
  min-height: 0;
}

.casino__xat.xat--plegat {
  align-self: start;
  height: auto;
}

/* Pantalles estretes (mòbil, tauleta vertical): no hi cap res a sobre del joc,
   així que tot va en columna: barra, joc, vídeo, xat i presents */
@media (max-width: 900px) {
  .casino {
    display: flex;
    flex-direction: column;
    overflow: visible;
  }

  .casino__game {
    position: relative;
    order: 1;
    height: min(65vh, 520px);
    overflow: hidden;
    border: 2px solid var(--color-gold-dark);
    border-radius: var(--radius-md);
  }

  .casino__esquerra {
    display: contents;
  }

  .casino__video {
    order: 2;
  }

  .casino__blackjack {
    order: 3;
    width: auto;
  }

  .casino__xat {
    order: 4;
    height: auto;
  }

  .casino__presents {
    order: 5;
    overflow: visible;
  }

  .casino__ajuda {
    display: none;
  }
}
</style>
