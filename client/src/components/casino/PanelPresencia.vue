<script setup>
import JugadorItem from '@/components/lobby/JugadorItem.vue'
import { ZONAS, buscarZona } from '@/data/zonas'
import { useJugadoresStore } from '@/stores/jugadores'
import { useSesionStore } from '@/stores/sesion'
import { useJugadoresOrdenados } from '@/composables/useJugadoresOrdenados'
import { usePlegable } from '@/composables/usePlegable'

const jugadores = useJugadoresStore()
const sesion = useSesionStore()
const listaOrdenada = useJugadoresOrdenados()

// Se puede plegar para dejar más sitio (JAN-13).
const { abierto, alternar } = usePlegable('presents')
</script>

<template>
  <aside class="panel" aria-labelledby="titol-presents">
    <!-- El título es un botón: aria-expanded dice si está abierto, aria-controls qué abre -->
    <h2 id="titol-presents" class="panel__titol">
      <button
        type="button"
        class="boton-plegar"
        :aria-expanded="abierto"
        aria-controls="contingut-presents"
        @click="alternar"
      >
        <span>
          Presents
          <span class="panel__total">{{ jugadores.total }}</span>
        </span>
        <span class="boton-plegar__flecha" aria-hidden="true">▾</span>
      </button>
    </h2>

    <!-- v-show (no v-if): al plegar solo se oculta, la lista no se vuelve a crear -->
    <div v-show="abierto" id="contingut-presents" class="panel__contingut">
      <!-- Resumen por zona: cuánta gente hay en cada sitio -->
      <ul class="zones" aria-label="Gent per zona">
        <li
          v-for="zona in ZONAS"
          :key="zona.id"
          class="zona"
          :class="{ 'zona--buida': !jugadores.porZona[zona.id] }"
        >
          <span aria-hidden="true">{{ zona.icono }}</span>
          <span class="zona__nom">{{ zona.nombre }}</span>
          <span class="zona__num">{{ jugadores.porZona[zona.id] ?? 0 }}</span>
        </li>
      </ul>

      <TransitionGroup name="llista" tag="ul" class="llista" aria-live="polite">
        <JugadorItem
          v-for="jugador in listaOrdenada"
          :key="jugador.id"
          :jugador="jugador"
          :es-yo="jugador.id === sesion.id"
        >
          <!-- Sustituimos la etiqueta de estado del lobby por la zona -->
          <template #etiqueta>
            <span class="etiqueta-zona" :class="{ 'etiqueta-zona--activa': jugador.zona }">
              <span aria-hidden="true">{{ buscarZona(jugador.zona).icono }}</span>
              {{ buscarZona(jugador.zona).nombre }}
            </span>
          </template>
        </JugadorItem>
      </TransitionGroup>
    </div>
  </aside>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-4);
  /* Mateix marc daurat que les targetes (BaseCard) */
  background: var(--gradient-surface);
  border: 1px solid var(--color-gold-dark);
  border-radius: var(--radius-lg);
  box-shadow:
    inset 0 0 0 4px rgba(5, 17, 11, 0.9),
    inset 0 0 0 5px var(--color-border-gold),
    var(--shadow-card);
}

.panel__titol {
  margin: 0;
  font-size: var(--font-size-md);
}

.panel__contingut {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.panel__total {
  color: var(--color-gold);
  font-family: var(--font-pixel);
}

.zones {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.zona {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-2);
  background: var(--color-surface-raised);
  border-radius: var(--radius-sm);
  font-size: var(--font-size-sm);
}

.zona--buida {
  opacity: 0.55;
}

.zona__nom {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zona__num {
  color: var(--color-gold-light);
  font-weight: 700;
}

.llista {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.etiqueta-zona {
  flex-shrink: 0;
  padding: var(--space-1) var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  white-space: nowrap;
}

.etiqueta-zona--activa {
  border-color: var(--color-gold);
  color: var(--color-gold-light);
}

/* Misma animación que en el lobby */
.llista-enter-active,
.llista-leave-active,
.llista-move {
  transition:
    opacity 200ms ease-out,
    transform 200ms ease-out;
}

.llista-enter-from,
.llista-leave-to {
  opacity: 0;
  transform: translateX(-12px);
}

.llista-leave-active {
  position: absolute;
  width: 100%;
}

@media (prefers-reduced-motion: reduce) {
  .llista-enter-active,
  .llista-leave-active,
  .llista-move {
    transition: none;
  }
}
</style>
