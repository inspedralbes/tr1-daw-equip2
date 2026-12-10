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

/* Cada color és una fitxa de pòquer: el color el posa la plantilla, i el cantell a ratlles blanques,
   aquest ::after (amb una màscara perquè només es vegi l'anell de fora) */
.color {
  position: relative;
  width: 40px;
  height: 40px;
  border: 2px solid rgba(0, 0, 0, 0.45);
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.5);
  transition: transform var(--transition-fast), box-shadow var(--transition-fast);
}

.color::after {
  content: '';
  position: absolute;
  inset: 1px;
  border-radius: 50%;
  background: repeating-conic-gradient(rgba(255, 255, 255, 0.85) 0 14deg, transparent 14deg 45deg);
  -webkit-mask: radial-gradient(circle, transparent 0 58%, #000 60%);
  mask: radial-gradient(circle, transparent 0 58%, #000 60%);
  pointer-events: none;
}

.color:hover {
  transform: translateY(-2px) rotate(-10deg);
}

.color--triat {
  transform: translateY(-3px);
  box-shadow: 0 0 0 3px var(--color-gold-light), 0 0 16px rgba(246, 220, 139, 0.6);
}
</style>
