import { computed } from 'vue'
import { useJugadoresStore } from '@/stores/jugadores'
import { useSesionStore } from '@/stores/sesion'

// Lista de jugadores con yo primero y el resto por orden alfabético.
// La usan el Lobby (JAN-03) y el panel de presencia del Casino (JAN-06): así el orden
// es el mismo en las dos pantallas y la lógica está en un solo sitio.
export function useJugadoresOrdenados() {
  const jugadores = useJugadoresStore()
  const sesion = useSesionStore()

  // Se ordena una copia ([...]) porque sort() modifica el array y el del store no se toca.
  return computed(() =>
    [...jugadores.lista].sort((a, b) => {
      if (a.id === sesion.id) return -1
      if (b.id === sesion.id) return 1
      return a.nombre.localeCompare(b.nombre, 'ca')
    }),
  )
}
