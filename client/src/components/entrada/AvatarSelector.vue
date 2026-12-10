<script setup>
import { AVATARES, urlPersonatge } from '@/data/avatares'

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
      :style="{
        '--avatar-color': color ?? 'var(--color-border)',
        '--avatar-sprite': `url(${urlPersonatge(opcion.id)})`,
      }"
      @click="avatar = opcion.id"
    >
      <!-- El personatge de veritat (el mateix que al casino), mirant endavant -->
      <span class="avatar__sprite" aria-hidden="true"></span>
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

/* El personatge a mida x2: fotograma 64x64 de la fila «avall» (la 3a) de la fulla de caminar.
   El requadre talla el buit del voltant; a sota, l'anell del color triat, com al joc. */
.avatar__sprite {
  width: 96px;
  height: 112px;
  background:
    var(--avatar-sprite) -16px -272px / 1152px 512px no-repeat,
    radial-gradient(ellipse 32% 7% at 50% 93%, var(--avatar-color) 85%, transparent 100%);
  image-rendering: pixelated;
}

/* El triat camina sense moure's del lloc (els 8 passos de la fila «avall») */
.avatar--triat .avatar__sprite {
  animation: caminar 0.7s steps(8) infinite;
}

@keyframes caminar {
  from {
    background-position: -144px -272px, 0 0;
  }
  to {
    background-position: -1168px -272px, 0 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .avatar--triat .avatar__sprite {
    animation: none;
  }
}

.avatar__nom {
  font-size: var(--font-size-sm);
  text-align: center;
}
</style>
