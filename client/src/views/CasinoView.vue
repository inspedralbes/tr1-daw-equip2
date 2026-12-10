<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@/components/ui/BaseButton.vue'
import PhaserCanvas from '@/components/PhaserCanvas.vue'
import PanelPresencia from '@/components/casino/PanelPresencia.vue'
import ContadorFichas from '@/components/casino/ContadorFichas.vue'
// import { iniciarSimulacion } from '@/services/simulacionZonas' // ⚠️ PROVISIONAL hasta MIG-05
import { actualizarEstado } from '@/services/socket'
import { useVideoZona } from '@/composables/useVideoZona'
import PanelVideo from '@/components/casino/PanelVideo.vue'
import PanelChat from '@/components/casino/PanelChat.vue'
import PanelBlackjack from '@/components/casino/PanelBlackjack.vue'
import { useAvisosCasino } from '@/composables/useAvisosCasino'
import { useSesionStore } from '@/stores/sesion'
import { useVisitaStore } from '@/stores/visita'
import { useJugadoresStore } from '@/stores/jugadores'
import PanelRuleta from '@/components/casino/PanelRuleta.vue'

const router = useRouter()
const errorSalida = ref('')
const { local, remots, dins, confirmada, error, sortir } = useVideoZona()

// Avisos de zona, llamada, mesa, casino y premios (JAN-11).
useAvisosCasino({ confirmada })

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
    <div class="casino__toolbar">
      <h1>Casino</h1>
      <div class="casino__accions">
        <ContadorFichas />
        <BaseButton variant="danger" @click="sortirCasino">Sortir</BaseButton>
      </div>
    </div>

    <p v-if="errorSalida" role="alert">
      {{ errorSalida }}
    </p>

 <div class="casino__cos">
  <div>
    <div class="casino__game" aria-label="Espai del casino">
      <PhaserCanvas />
    </div>

    <PanelVideo
      v-if="dins"
      :local="local"
      :remots="remots"
      class="casino__video"
      @sortir="sortir"
    />

    <PanelRuleta v-if="enRuleta" class="casino__ruleta" />

    <p v-if="error" role="alert">
      {{ error }}
    </p>

    <!-- Blackjack: surt sol a la zona de les taules -->
    <PanelBlackjack class="casino__video" />
    </div>

    <!-- Columna derecha: quién hay y el chat (JAN-07) -->
    <div class="casino__lateral">
      <PanelPresencia class="casino__panel" />
      <PanelChat />
    </div>
  </div>
  </div>
</template>

<style scoped>
.casino {
  margin: 0 auto;
}

.casino__video,
.casino__ruleta {
  margin-top: var(--space-4);
}

.casino__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
}

.casino__toolbar h1 {
  margin: 0;
}

.casino__accions {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

/* Mapa a la izquierda y panel a la derecha; en pantallas estrechas, uno debajo del otro.
   La columna derecha crece con la pantalla: 280px en un portátil, hasta 400px en una grande. */
.casino__cos {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(280px, 24vw, 400px);
  align-items: start;
  gap: var(--space-4);
}

@media (max-width: 960px) {
  .casino__cos {
    grid-template-columns: 1fr;
  }
}

.casino__game {
  /* El mapa es 4:3. Su ancho máximo es el que hace que el ALTO quepa en la pantalla
     (100vh menos la cabecera y la barra del casino, unos 12rem). Así en un portátil
     no hay que hacer scroll para ver el mapa entero. */
  max-width: max(480px, calc((100vh - 12rem) * 4 / 3));
  margin-inline: auto;
  overflow: hidden;
  background: var(--color-felt);
  border: 4px solid var(--color-gold);
  border-radius: var(--radius-md);
  line-height: 0; /* quita el hueco de debajo del canvas */
}

/* El canvas de Phaser mide 800×600: lo escalamos para que ocupe el ancho disponible.
   :deep() hace falta porque el <canvas> lo crea Phaser, no esta plantilla (scoped no llega). */
.casino__game :deep(canvas) {
  display: block;
  width: 100%;
  height: auto;
}

.casino__lateral {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.casino__panel {
  max-height: 40vh;
  overflow-y: auto;
}
</style>
