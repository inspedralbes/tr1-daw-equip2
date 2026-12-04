// ⚠️ PROVISIONAL (JAN-07): imita el chat del servidor hasta que Miguel tenga MIG-06.
//
// - enviar(): en vez de mandarlo al servidor, construye el mensaje como lo haría él
//   y lo mete en el store (solo lo ves tú).
// - iniciarConversacion(): cada pocos segundos, otro jugador conectado escribe algo,
//   para ver el panel con movimiento. Solo en desarrollo.
//
// Cuando llegue MIG-06 se borra este archivo y las líneas SIMULAR de services/chat.js.
import { useChatStore } from '@/stores/chat'
import { useJugadoresStore } from '@/stores/jugadores'
import { useSesionStore } from '@/stores/sesion'

const FRASES = [
  'Hola a tots! 👋',
  'Algú per una partida de blackjack?',
  'La ruleta està que crema 🔥',
  'Vaig al bar, algú vol res?',
  'Quina sort a les escurabutxaques!',
  'Bona nit!',
]
const CADA_MS = 6000

let contador = 0
const alAzar = (array) => array[Math.floor(Math.random() * array.length)]

function construir(canal, zona, autor, text) {
  return {
    id: `sim-${Date.now()}-${contador++}`,
    canal,
    zona: canal === 'mesa' ? zona : null,
    autor: { id: autor.id, nombre: autor.nombre, color: autor.color },
    text,
    hora: Date.now(),
  }
}

export async function enviar(canal, texto) {
  const sesion = useSesionStore()
  const jugadores = useJugadoresStore()
  const zona = jugadores.buscar(sesion.id)?.zona ?? null
  if (canal === 'mesa' && !zona) return { ok: false, error: 'No ets a cap taula.' }
  useChatStore().agregar(construir(canal, zona, sesion, texto))
  return { ok: true }
}

export function iniciarConversacion() {
  const intervalo = setInterval(() => {
    const sesion = useSesionStore()
    const jugadores = useJugadoresStore()
    const otros = jugadores.lista.filter((j) => j.id !== sesion.id)
    if (otros.length === 0) return
    const autor = alAzar(otros)
    const miZona = jugadores.buscar(sesion.id)?.zona
    // Si el autor está en mi zona, a veces habla por la mesa.
    const canal = miZona && autor.zona === miZona && Math.random() < 0.5 ? 'mesa' : 'general'
    useChatStore().agregar(construir(canal, autor.zona, autor, alAzar(FRASES)))
  }, CADA_MS)
  return () => clearInterval(intervalo)
}
