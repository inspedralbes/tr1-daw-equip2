<script setup>
import { computed } from 'vue'
import { buscarAvatar } from '@/data/avatares'

const props = defineProps({
  // { id, nombre, avatar, color, estado }, tal como está en el store de jugadores.
  jugador: { type: Object, required: true },
  // true si es el jugador de esta pestaña: se marca con «(tu)».
  esYo: { type: Boolean, default: false },
})

const avatar = computed(() => buscarAvatar(props.jugador.avatar))
const enCasino = computed(() => props.jugador.estado === 'casino')
</script>

<template>
  <li class="jugador" :class="{ 'jugador--jo': esYo }">
    <span
      class="jugador__avatar"
      :style="{ '--jugador-color': jugador.color ?? 'var(--color-surface-raised)' }"
      :title="avatar.nombre"
      aria-hidden="true"
    >
      {{ avatar.emoji }}
    </span>

    <span class="jugador__nom">
      {{ jugador.nombre }}
      <span v-if="esYo" class="jugador__jo">(tu)</span>
    </span>
    <!-- Slot con contenido por defecto: el lobby no pasa nada y se ve el estado;
         el panel del casino lo sustituye por la zona (JAN-06). -->
    <slot name="etiqueta">
      <span
        class="jugador__estat"
        :class="{
          'jugador__estat--casino': enCasino,
          'jugador__estat--reconnectant': jugador.reconectando,
        }"
      >
        {{ jugador.reconectando ? 'Reconectant…' : enCasino ? 'Al casino' : 'Al lobby' }}
      </span>
    </slot>
  </li>
</template>

<style scoped>
.jugador {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-3);
  background: var(--color-surface-raised);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
}

.jugador--jo {
  border-color: var(--color-gold);
}

.jugador__avatar {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--jugador-color);
  font-size: 1.4rem;
}

.jugador__nom {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.jugador__jo {
  color: var(--color-gold-light);
  font-weight: 400;
}

.jugador__estat {
  flex-shrink: 0;
  padding: var(--space-1) var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.jugador__estat--casino {
  border-color: var(--color-gold);
  color: var(--color-gold-light);
}

.jugador__estat--reconnectant {
  border-color: var(--color-gold);
  color: var(--color-gold-light);
}
</style>
