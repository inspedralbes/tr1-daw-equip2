<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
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
import { useBloqueigPartida } from '@/composables/useBloqueigPartida'
import { useSesionStore } from '@/stores/sesion'
import { useVisitaStore } from '@/stores/visita'
import { useJugadoresStore } from '@/stores/jugadores'
import PanelRuleta from '@/components/casino/PanelRuleta.vue'
import PanelCaja from '@/components/casino/PanelCaja.vue'
import PanelBar from '@/components/casino/PanelBar.vue'
import ZonaAvisos from '@/components/ui/ZonaAvisos.vue'

const router = useRouter()
const errorSalida = ref('')
const { local, remots, dins, confirmada, error, estatIce, sortir } = useVideoZona()

// Avisos de zona, llamada, mesa, casino y premios (JAN-11).
useAvisosCasino({ confirmada })

// No es pot marxar a mitja partida (blackjack o ruleta): ni de la taula ni del casino.
const { enPartida, avisarNoPotsSortir } = useBloqueigPartida()

// Panel de la ruleta (JAN-09): solo mientras estás sentado en la mesa de ruleta.
const sesion = useSesionStore()
const jugadores = useJugadoresStore()
const enRuleta = computed(() => jugadores.buscar(sesion.id)?.zona === 'roulette')

// Resumen de la visita (JAN-10): se apunta desde que entras hasta que sales.
const visita = useVisitaStore()
onMounted(() => visita.iniciar(sesion.saldo))

// Cada persona que aparece en tu llamada cuenta como «has parlat amb».
watch(
  remots,
  (lista) => {
    for (const remoto of lista) visita.agregarCompanero(remoto.id, remoto.nom)
  },
  { deep: true },
)

// Avisa al servidor de que el jugador abandona el casino.
async function sortirCasino() {
  errorSalida.value = ''
  if (enPartida.value) {
    avisarNoPotsSortir()
    return
  }

  try {
    const respuesta = await actualizarEstado('lobby')

    if (!respuesta.ok) {
      errorSalida.value = respuesta.error
      return
    }

    visita.terminar(sesion.saldo)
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

// ── Què tapen el xat i la taula de joc ──
// El xat va a sobre del joc a la dreta i la taula, a baix al mig. La escena ho necessita
// saber per deixar el jugador al mig de la part lliure ('joc:marge-dret' i 'joc:marge-baix').
const joc = ref(null)
const xat = ref(null)
const taula = ref(null)
let observador = null

function enviarMarges() {
  const rectJoc = joc.value?.getBoundingClientRect()
  const rectXat = xat.value?.$el?.getBoundingClientRect()
  const rectTaula = taula.value?.getBoundingClientRect()
  if (!rectJoc || !rectXat || !rectTaula) return

  // el xat només compta si està a sobre del joc i és alt (plegat o a sota, al mòbil, no tapa)
  const tapa = rectXat.height > rectJoc.height / 2 && rectXat.top < rectJoc.bottom
  eventBus.emit('joc:marge-dret', tapa ? Math.max(0, rectJoc.right - rectXat.left) : 0)

  // la taula fa 0 d'alt si no hi és; al mòbil va a sota del joc i no tapa res
  const tapaBaix = rectTaula.height > 0 ? Math.max(0, rectJoc.bottom - rectTaula.top) : 0
  eventBus.emit('joc:marge-baix', tapaBaix)
}

onMounted(() => {
  document.addEventListener('fullscreenchange', actualitzarPantallaCompleta)

  // ResizeObserver: avisa quan canvia la mida del joc, del xat o de la taula
  // (finestra, plegar el xat, entrar o sortir de la zona del blackjack o la ruleta...)
  observador = new ResizeObserver(enviarMarges)
  observador.observe(joc.value)
  observador.observe(xat.value.$el)
  observador.observe(taula.value)
  // la escena arrenca més tard que la vista: quan està preparada, li tornem a enviar
  eventBus.on('preparat', enviarMarges)
})

onUnmounted(() => {
  document.removeEventListener('fullscreenchange', actualitzarPantallaCompleta)
  observador?.disconnect()
  eventBus.off('preparat', enviarMarges)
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
    <PanelCaja />
    <PanelBar />

    <!-- Esquerra: fitxes i botons, qui hi ha, els avisos i com es juga -->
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

      <!-- Avisos (JAN-11): sota els presents, on no tapen el joc ni el vídeo -->
      <ZonaAvisos lateral />

      <p class="casino__ajuda">
        <span><kbd>←↑↓→</kbd> o <kbd>WASD</kbd> moure't</span>
        <span><kbd>E</kbd> usar l'escurabutxaques, la caixa o la barra del bar</span>
        <span><kbd>Esc</kbd> o clic al joc: deixar el xat</span>
      </p>
    </div>

    <PanelVideo
      v-if="dins"
      :local="local"
      :remots="remots"
      :estat-ice="estatIce"
      class="casino__video"
      @sortir="sortir"
    />

    <!-- Baix al mig: la taula de joc de la zona on ets (blackjack o ruleta).
         El div sempre hi és (els panells tenen v-if) i així es pot mesurar què tapa -->
    <div ref="taula" class="casino__taula">
      <PanelBlackjack />
      <PanelRuleta v-if="enRuleta" />
    </div>

    <!-- Dreta: el xat translúcid (JAN-07), es veu el joc a través -->
    <PanelChat ref="xat" class="casino__xat" />
  </div>
</template>

<style scoped>
/* Escenari: el joc a tota la pantalla i tres columnes de panells a sobre.
   esquerra: fitxes, presents i avisos · mig: lliure (vídeo a dalt) · dreta: xat */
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
.casino__taula,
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

/* Blackjack o ruleta: la taula surt a baix al mig i la càmera puja el jugador a sobre.
   L'aspecte és de cada panell (PanelBlackjack, PanelRuleta) */
.casino__taula {
  grid-column: 2;
  grid-row: 2;
  align-self: end;
  justify-self: center;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: min(420px, 100%);
  max-height: 100%;
  min-height: 0;
}

/* si la pantalla és baixa i no hi cap, la taula fa scroll per dins */
.casino__taula > :deep(*) {
  min-height: 0;
  overflow-y: auto;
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

  .casino__taula {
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
