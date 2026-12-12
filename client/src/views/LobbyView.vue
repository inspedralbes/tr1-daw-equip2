<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import JugadorItem from '@/components/lobby/JugadorItem.vue'
import { useSesionStore } from '@/stores/sesion'
import { useJugadoresStore } from '@/stores/jugadores'
import { useJugadoresOrdenados } from '@/composables/useJugadoresOrdenados'
import { actualizarEstado } from '@/services/socket'

const router = useRouter()
const sesion = useSesionStore()
const jugadores = useJugadoresStore()
const errorEntrada = ref('')

// Yo primero y el resto por orden alfabético (composable compartido con el Casino, JAN-06).
const listaOrdenada = useJugadoresOrdenados()

// Salir de verdad: desconecta del servidor y vuelve a la Entrada (JAN-02).
function sortir() {
  sesion.salir()
  router.push({ name: 'entrada' })
}

// Solicita al servidor entrar al casino antes de cambiar de pantalla.
async function entrarCasino() {
  errorEntrada.value = ''

  try {
    const respuesta = await actualizarEstado('casino')

    if (!respuesta.ok) {
      errorEntrada.value = respuesta.error
      return
    }

    router.push({ name: 'casino' })
  } catch (error) {
    errorEntrada.value = "No s'ha pogut contactar amb el servidor."
    console.error('Error al entrar al casino:', error)
  }
}
</script>

<template>
  <div class="view">
    <BaseCard title="Lobby">
      <!-- Perfil y ránking (JAN-12) -->
      <nav class="enllacos" aria-label="El meu compte">
        <RouterLink :to="{ name: 'perfil' }">👤 El meu perfil</RouterLink>
        <RouterLink :to="{ name: 'ranquing' }">🏆 Rànquing</RouterLink>
      </nav>

      <p v-if="errorEntrada" class="avis" role="alert">
          {{ errorEntrada }}
      </p>

      <!-- aria-live: el lector de pantalla anuncia los cambios del contador -->
      <div class="comptadors" aria-live="polite">
        <p class="comptador">
          <span class="comptador__numero">{{ jugadores.total }}</span>
          {{ jugadores.total === 1 ? 'jugador connectat' : 'jugadors connectats' }}
        </p>
        <p class="comptador">
          <span class="comptador__numero">{{ jugadores.enCasino.length }}</span>
          dins del casino
        </p>
      </div>

      <TransitionGroup v-if="listaOrdenada.length" name="llista" tag="ul" class="llista">
        <JugadorItem
          v-for="jugador in listaOrdenada"
          :key="jugador.id"
          :jugador="jugador"
          :es-yo="jugador.id === sesion.id"
        />
      </TransitionGroup>
      <p v-else class="buit">Encara no hi ha ningú connectat.</p>

      <template #footer>
        <BaseButton variant="secondary" @click="sortir">Sortir</BaseButton>
        <BaseButton @click="entrarCasino">Entra al casino</BaseButton>
      </template>
    </BaseCard>
  </div>
</template>

<style scoped>
.view {
  max-width: 640px;
  margin: 0 auto;
}

.enllacos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
  font-weight: 600;
}

.avis {
  margin: 0 0 var(--space-4);
  padding: var(--space-3);
  border: 1px solid var(--color-red);
  border-radius: var(--radius-sm);
  color: var(--color-red-light);
}

.comptadors {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-6);
  margin-bottom: var(--space-4);
}

.comptador {
  margin: 0;
  color: var(--color-text-muted);
}

.comptador__numero {
  color: var(--color-gold);
  font-family: var(--font-pixel);
  font-size: var(--font-size-lg);
}

.llista {
  position: relative; /* referencia para el position: absolute de los que se van */
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.buit {
  color: var(--color-text-muted);
}

/* Animación de <TransitionGroup>: los que entran aparecen y los que se van se desvanecen. */
.llista-enter-active,
.llista-leave-active {
  transition:
    opacity 200ms ease-out,
    transform 200ms ease-out;
}

.llista-enter-from,
.llista-leave-to {
  opacity: 0;
  transform: translateX(-12px);
}

/* Mientras se va, sale del flujo para que los demás se recoloquen (con .llista-move). */
.llista-leave-active {
  position: absolute;
  width: 100%;
}

.llista-move {
  transition: transform 200ms ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .llista-enter-active,
  .llista-leave-active,
  .llista-move {
    transition: none;
  }
}
</style>
