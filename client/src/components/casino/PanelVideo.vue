<script setup>
import VideoTile from '@/components/VideoTile.vue'
import { useSesionStore } from '@/stores/sesion'
import BaseButton from '@/components/ui/BaseButton.vue'
import { useLlamadaStore } from '@/stores/llamada'
import { computed } from 'vue'
import { useJugadoresStore } from '@/stores/jugadores'

const sesion = useSesionStore()
const llamada = useLlamadaStore()
const jugadores = useJugadoresStore()

const props = defineProps({
  local: { type: Object, default: null },
  remots: { type: Array, default: () => [] },
  estatIce: { type: String, default: '' },
})

const tieneMicro = computed(() => {
  return props.local && props.local.getAudioTracks().length > 0
})

const tieneCamara = computed(() => {
  return props.local && props.local.getVideoTracks().length > 0
})

const emit = defineEmits(['sortir'])
</script>

<template>
  <section class="panel-video">
    <h2>Videotrucada</h2>
    <p v-if="estatIce" class="estat-ice">
      {{ estatIce }}
    </p>
    <div class="estat-video">
  <span v-if="!tieneMicro" class="desactivat">
    Micròfon no disponible
  </span>

  <span v-else :class="{ desactivat: !llamada.microActivo }">
    {{ llamada.microActivo ? 'Micròfon actiu' : 'Micròfon silenciat' }}
  </span>

  <span v-if="!tieneCamara" class="desactivat">
    Càmera no disponible
  </span>

  <span v-else :class="{ desactivat: !llamada.camaraActiva }">
    {{ llamada.camaraActiva ? 'Càmera activa' : 'Càmera apagada' }}
  </span>
</div>
    <div class="graella-video">
  <VideoTile
    :stream="local"
    :nom="sesion.nombre + ' (tu)'"
    :foto="sesion.foto"
    :camara-activa="llamada.camaraActiva"
    local
  />

  <VideoTile
    v-for="remot in remots"
    :key="remot.id"
    :stream="remot.stream"
    :nom="remot.nom"
    :estat="remot.tipusConnexio
  ? remot.estat + ' · ' + remot.tipusConnexio
  : remot.estat
    :foto="jugadores.buscar(remot.id)?.foto"
    :camara-activa="jugadores.buscar(remot.id)?.camaraActiva ?? false"
     />
    </div>
    <div class="controls-video">
  <BaseButton
    :disabled="!tieneMicro"
    @click="llamada.alternarMicro()"
  >
    {{ llamada.microActivo ? 'Silenciar micro' : 'Activar micro' }}
  </BaseButton>

  <BaseButton
    :disabled="!tieneCamara"
    @click="llamada.alternarCamara()"
  >
    {{ llamada.camaraActiva ? 'Apagar càmera' : 'Activar càmera' }}
  </BaseButton>

  <BaseButton variant="danger" @click="emit('sortir')">
    Sortir de la trucada
  </BaseButton>
</div>
  </section>
</template>

<style scoped>
.panel-video {
  padding: var(--space-4);
  background: var(--color-surface-raised);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
}

.panel-video h2 {
  margin-top: 0;
}

.estat-video {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
  font-size: var(--font-size-sm);
  color: #4ade80;
}

.desactivat {
  color: var(--color-red-light);
}

.graella-video {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-3);
}

.controls-video {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-3);
  margin-top: var(--space-4);
}
.estat-ice {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  margin-bottom: var(--space-3);
}
</style>