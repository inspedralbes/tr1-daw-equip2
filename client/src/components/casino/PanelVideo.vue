<script setup>
import VideoTile from '@/components/VideoTile.vue'
import { useSesionStore } from '@/stores/sesion'
import { useLlamadaStore } from '@/stores/llamada'
import { computed } from 'vue'
import { useJugadoresStore } from '@/stores/jugadores'

const sesion = useSesionStore()
const llamada = useLlamadaStore()
const jugadores = useJugadoresStore()

const props = defineProps({
  local: { type: Object, default: null },
  remots: { type: Array, default: () => [] },
  estatIce: { type: String, default: '' }, // JOR-05: 'carregant', 'turn', 'nomesStun' o 'senseTurn'
})

// Només avisem quan la trucada va sense TURN: entre xarxes diferents
// (l'institut, les dades del mòbil...) potser no es podrà connectar.
const AVISOS_ICE = {
  nomesStun: 'Sense servidor TURN: amb altres xarxes potser no connecta.',
  senseTurn: 'El TURN no respon: amb altres xarxes potser no connecta.',
}
const avisIce = computed(() => AVISOS_ICE[props.estatIce] ?? '')

// Quan ja està connectada, diem per on va el vídeo (Directa o TURN, JOR-05).
// Així es veu a les proves entre xarxes diferents si fa servir el TURN.
// (useSalaVideo buida tipusConnexio quan la connexió no està connectada)
function textEstat(remot) {
  return remot.tipusConnexio || remot.estat
}

const tieneMicro = computed(() => {
  return props.local && props.local.getAudioTracks().length > 0
})

const tieneCamara = computed(() => {
  return props.local && props.local.getVideoTracks().length > 0
})

// Els botons són només una icona: el text va al title (es veu en passar el ratolí)
// i al lector de pantalla. Diu què passarà si hi cliques.
const textMicro = computed(() => {
  if (!tieneMicro.value) return 'Micròfon no disponible'
  return llamada.microActivo ? 'Silenciar micro' : 'Activar micro'
})

const textCamara = computed(() => {
  if (!tieneCamara.value) return 'Càmera no disponible'
  return llamada.camaraActiva ? 'Apagar càmera' : 'Activar càmera'
})

const emit = defineEmits(['sortir'])
</script>

<template>
  <!-- Tira compacta: va a sobre del joc, a dalt, i no tapa el jugador (que va al mig) -->
  <!-- Sense TURN: l'avís curt va a la nostra càmera i el text sencer al title -->
  <section class="panel-video" aria-labelledby="titol-video" :title="avisIce || null">
    <h2 id="titol-video" class="sr-only">Videotrucada</h2>
    <p v-if="avisIce" class="sr-only" role="status">{{ avisIce }}</p>

    <div class="graella-video">
      <VideoTile
        :stream="local"
        :nom="sesion.nombre + ' (tu)'"
        :foto="sesion.foto"
        :camara-activa="llamada.camaraActiva"
        :micro-actiu="llamada.microActivo"
        :estat="avisIce ? 'sense TURN' : ''"
        local
      />

      <VideoTile
        v-for="remot in remots"
        :key="remot.id"
        :stream="remot.stream"
        :nom="remot.nom"
        :estat="textEstat(remot)"
        :foto="jugadores.buscar(remot.id)?.foto"
        :camara-activa="jugadores.buscar(remot.id)?.camaraActiva ?? false"
        :micro-actiu="jugadores.buscar(remot.id)?.microActivo ?? false"
      />
    </div>

    <div class="controls-video">
      <button
        type="button"
        class="control"
        :class="{ 'control--apagat': !tieneMicro || !llamada.microActivo }"
        :disabled="!tieneMicro"
        :title="textMicro"
        @click="llamada.alternarMicro()"
      >
        <span class="sr-only">{{ textMicro }}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          <path v-if="!tieneMicro || !llamada.microActivo" d="M4 4l16 16" />
        </svg>
      </button>

      <button
        type="button"
        class="control"
        :class="{ 'control--apagat': !tieneCamara || !llamada.camaraActiva }"
        :disabled="!tieneCamara"
        :title="textCamara"
        @click="llamada.alternarCamara()"
      >
        <span class="sr-only">{{ textCamara }}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="7" width="12" height="10" rx="2" />
          <path d="M15 11l6-3v8l-6-3z" />
          <path v-if="!tieneCamara || !llamada.camaraActiva" d="M3 4l18 16" />
        </svg>
      </button>

      <button
        type="button"
        class="control control--penjar"
        title="Sortir de la trucada"
        @click="emit('sortir')"
      >
        <span class="sr-only">Sortir de la trucada</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            class="ple"
            d="M2.5 14.5c5.3-5 13.7-5 19 0l-2.3 2.6-3.6-1.3-.4-2.6a10.5 10.5 0 0 0-6.4 0l-.4 2.6-3.6 1.3z"
          />
        </svg>
      </button>
    </div>
  </section>
</template>

<style scoped>
.panel-video {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2);
  /* Vidre, com el xat */
  background: var(--color-glass);
  backdrop-filter: var(--blur-glass);
  border: 1px solid var(--color-border-gold);
  border-radius: var(--radius-md);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
}

/* Les càmeres en fila; si n'hi ha moltes, scroll de costat */
.graella-video {
  display: flex;
  gap: var(--space-2);
  min-width: 0;
  overflow-x: auto;
}

.graella-video > * {
  flex: 0 0 clamp(120px, 10vw, 168px);
}

/* el nom a sota de cada càmera, més petit perquè les càmeres ho són */
.graella-video :deep(.tile__peu) {
  padding: 2px var(--space-2);
  font-size: 0.72rem;
}

/* Botons rodons apilats a la dreta de les càmeres */
.controls-video {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.control {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  padding: 0;
  background: var(--color-surface-raised);
  border: 1px solid var(--color-gold);
  border-radius: 50%;
  color: var(--color-gold-light);
  cursor: pointer;
  transition:
    background var(--transition-fast),
    transform var(--transition-fast);
}

.control:hover:not(:disabled) {
  transform: scale(1.08);
}

.control:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

/* Micro o càmera apagats: en vermell i ratllats */
.control--apagat {
  border-color: var(--color-red-light);
  color: var(--color-red-light);
}

.control--penjar {
  background: var(--color-red);
  border-color: var(--color-red-light);
  color: var(--color-text);
}

.control svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.control svg .ple {
  fill: currentColor;
  stroke: none;
}

/* Al mòbil no hi ha espai de costat: càmeres a dalt i botons en fila a sota */
@media (max-width: 900px) {
  .panel-video {
    flex-direction: column;
    align-items: stretch;
  }

  .controls-video {
    flex-direction: row;
    justify-content: center;
  }
}
</style>
