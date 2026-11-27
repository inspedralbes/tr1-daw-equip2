<script setup>
import { AVATARES } from '@/data/avatares'

// defineModel crea una prop «modelValue» y su evento: el padre lo usa con v-model.
const avatar = defineModel({ type: String, default: null })

defineProps({
  // Color elegido, para pintar el fondo de cada avatar con él.
  color: { type: String, default: null },
})
</script>

<template>
  <!-- role="radiogroup" + role="radio": así un lector de pantalla entiende que es «elige uno» -->
  <div class="avatars" role="radiogroup" aria-label="Avatar">
    <button
      v-for="opcion in AVATARES"
      :key="opcion.id"
      type="button"
      role="radio"
      class="avatar"
      :class="{ 'avatar--triat': avatar === opcion.id }"
      :aria-checked="avatar === opcion.id"
      :title="opcion.nombre"
      :style="{ '--avatar-color': color ?? 'var(--color-surface-raised)' }"
      @click="avatar = opcion.id"
    >
      <span class="avatar__emoji" aria-hidden="true">{{ opcion.emoji }}</span>
      <span class="avatar__nom">{{ opcion.nombre }}</span>
    </button>
  </div>
</template>

<style scoped>
.avatars {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: var(--space-3);
}

.avatar {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-3) var(--space-2);
  background: var(--color-surface-raised);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  color: var(--color-text);
  font-family: var(--font-body);
  cursor: pointer;
  transition: border-color var(--transition-fast);
}

.avatar:hover {
  border-color: var(--color-gold-light);
}

.avatar--triat {
  border-color: var(--color-gold);
  box-shadow: 0 0 0 2px var(--color-gold);
}

.avatar__emoji {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--avatar-color);
  font-size: 1.75rem;
}

.avatar__nom {
  font-size: var(--font-size-sm);
  text-align: center;
}
</style>
