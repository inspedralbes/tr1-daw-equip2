import { computed, watch, onUnmounted } from 'vue'
import { useSesionStore } from '@/stores/sesion'
import { useJugadoresStore } from '@/stores/jugadores'
import { useLlamadaStore } from '@/stores/llamada'
import { useSalaVideo } from '@/composables/useSalaVideo'
import { socket } from '@/services/socket'

export function useVideoZona() {
  const sesion = useSesionStore()
  const jugadores = useJugadoresStore()
  const llamada = useLlamadaStore()
  const video = useSalaVideo(socket)

  const zonaActual = computed(() => {
    const jugador = jugadores.buscar(sesion.id)

    if (!jugador) {
      return null
    }

    return jugador.zona
  })

  // Entrar o sortir de la trucada quan canviem de zona
  watch(zonaActual, async (nuevaZona) => {
    video.sortir()
    llamada.salir()

    if (nuevaZona === 'roulette' || nuevaZona === 'blackjack') {
      llamada.unirse(nuevaZona)
      await video.unirse(nuevaZona, sesion.nombre)
    }
  }, { immediate: true })

  // Actualitzar els participants de la trucada
  watch(video.remots, (participantes) => {
    llamada.participantes = participantes.map(p => p.id)
  }, { deep: true })

  // Netejar el store quan es tanca la trucada
  watch(video.dins, (dins) => {
    if (!dins) {
      llamada.salir()
    }
  })

  onUnmounted(() => {
    llamada.salir()
  })

  return video
}