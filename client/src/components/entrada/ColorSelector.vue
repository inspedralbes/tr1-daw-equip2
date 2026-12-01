<script setup>
import { COLORES } from '@/data/avatares'

const color = defineModel({ type: String, default: null })
</script>

<template>
  <div class="colors" role="radiogroup" aria-label="Color">
    <button
      v-for="opcion in COLORES"
      :key="opcion.valor"
      type="button"
      role="radio"
      class="color"
      :class="{ 'color--triat': color === opcion.valor }"
      :aria-checked="color === opcion.valor"
      :aria-label="opcion.nombre"
      :title="opcion.nombre"
      :style="{ background: opcion.valor }"
      @click="color = opcion.valor"
    />
  </div>
</template>

<style scoped>
.colors {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.color {
  width: 36px;
  height: 36px;
  border: 3px solid transparent;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 0 0 2px var(--color-border);
}

.color--triat {
  border-color: var(--color-text);
  box-shadow: 0 0 0 2px var(--color-gold);
}
</style>
