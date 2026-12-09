<script setup>
import { useAvisosStore } from '@/stores/avisos'

// Pinta los avisos del store (JAN-11). Va una sola vez, en App.vue: así sirve en todas las vistas.
const avisos = useAvisosStore()
</script>

<template>
  <!-- role="status" + aria-live="polite": el lector de pantalla lee cada aviso nuevo
       sin interrumpir lo que esté diciendo. -->
  <div class="avisos" role="status" aria-live="polite">
    <TransitionGroup name="avis">
      <div
        v-for="aviso in avisos.lista"
        :key="aviso.id"
        class="avis"
        :class="`avis--${aviso.tipo}`"
      >
        <span v-if="aviso.icono" class="avis__icona" aria-hidden="true">{{ aviso.icono }}</span>
        <span class="avis__text">{{ aviso.texto }}</span>
        <button
          type="button"
          class="avis__tancar"
          aria-label="Tanca l'avís"
          @click="avisos.cerrar(aviso.id)"
        >
          ×
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
/* Arriba en el centro, debajo de la cabecera: ahí no hay botones (Sortir y las fichas
   están a la derecha, el chat y el vídeo más abajo). */
.avisos {
  position: fixed;
  top: 4.5rem;
  left: 50%;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  width: min(380px, calc(100vw - 2 * var(--space-4)));
  transform: translateX(-50%);
  /* El contenedor no captura clics: si no, taparía lo que hay debajo aunque esté vacío. */
  pointer-events: none;
}

.avis {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  padding: var(--space-2) var(--space-3);
  background: var(--gradient-surface);
  border: 1px solid var(--color-border-gold);
  border-left-width: 6px;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-card), 0 0 18px rgba(217, 178, 76, 0.18);
  font-size: var(--font-size-sm);
  pointer-events: auto; /* el aviso sí: hay que poder cerrarlo */
}

.avis--exit {
  border-left-color: var(--color-felt);
}

.avis--premi {
  border-color: var(--color-gold);
  color: var(--color-gold-light);
  font-weight: 700;
}

.avis--error {
  border-left-color: var(--color-red);
}

.avis__icona {
  font-size: 1.25rem;
}

.avis__text {
  flex: 1;
  min-width: 0;
}

.avis__tancar {
  padding: 0 var(--space-1);
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 1.25rem;
  line-height: 1;
  cursor: pointer;
}

.avis__tancar:hover {
  color: var(--color-text);
}

/* Entran bajando un poco y se van desvaneciéndose */
.avis-enter-active,
.avis-leave-active {
  transition:
    opacity 200ms ease-out,
    transform 200ms ease-out;
}

.avis-enter-from {
  opacity: 0;
  transform: translateY(-8px);
}

.avis-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .avis-enter-active,
  .avis-leave-active {
    transition: none;
  }
}
</style>
