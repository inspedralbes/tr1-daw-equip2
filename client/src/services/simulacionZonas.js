// ⚠️ PROVISIONAL (JAN-06): simula los datos que todavía no envía el servidor.
//
// - Zonas: hasta que Miguel tenga MIG-05, cada pocos segundos mueve a un jugador al azar
//   a una zona al azar, para poder ver el panel de presencia funcionando.
// - Fichas: hasta que haya login (MIG-07) y base de datos (JOR-02), da 1000 fichas.
//
// Cuando llegue MIG-05 se borra este archivo y las líneas que lo usan en CasinoView.vue,
// y se añade la escucha del evento real en services/socket.js. Ver la guía de JAN-06.
import { useJugadoresStore } from '@/stores/jugadores'
import { useSesionStore } from '@/stores/sesion'
import { ZONAS } from '@/data/zonas'

const CADA_MS = 3000
const FICHAS_INICIALES = 1000

function alAzar(array) {
  return array[Math.floor(Math.random() * array.length)]
}

// Arranca la simulación y devuelve una función para pararla.
export function iniciarSimulacion() {
  const jugadores = useJugadoresStore()
  const sesion = useSesionStore()

  if (sesion.saldo === 0) sesion.saldo = FICHAS_INICIALES

  const intervalo = setInterval(() => {
    const jugador = alAzar(jugadores.lista)
    if (!jugador) return
    // null = fuera de cualquier zona (en el pasillo)
    const zona = alAzar([...ZONAS.map((z) => z.id), null])
    jugadores.actualizar(jugador.id, { zona })
  }, CADA_MS)

  return () => clearInterval(intervalo)
}
