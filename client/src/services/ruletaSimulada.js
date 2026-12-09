// ⚠️ PROVISIONAL (JAN-09): hace de servidor de la ruleta hasta que exista MIG-09.
// Cuando llegue MIG-09: borrar este archivo y las líneas SIMULAR de services/ruleta.js.
//
// Hace lo mismo que hará el servidor: rondas con fases y tiempos, número al azar,
// premios, y manda el estado ENTERO al store cada vez que cambia.
// Los otros jugadores que estén en la ruleta «apuestan» solos, para ver sus apuestas.
import { useRuletaStore } from '@/stores/ruleta'
import { useJugadoresStore } from '@/stores/jugadores'
import { useSesionStore } from '@/stores/sesion'
import { colorDe, premio, validar, IMPORTES } from '@/data/ruleta'

export const DURACION = { apostes: 15000, girant: 5000, resultat: 6000 } // ms
const SIGUIENTE = { apostes: 'girant', girant: 'resultat', resultat: 'apostes' }

let estado = null
let temporizador = null
let temporizadoresBots = []

const azar = (lista) => lista[Math.floor(Math.random() * lista.length)]

// Como el servidor: manda una COPIA (por la red llegaría un objeto nuevo).
function publicar() {
  useRuletaStore().establecer(structuredClone(estado))
}

function pasarA(fase) {
  estado.fase = fase
  estado.fiFase = Date.now() + DURACION[fase]

  if (fase === 'apostes') {
    estado.ronda++
    estado.apostes = []
    estado.resultat = null
    estado.premis = {}
    programarBots()
  }
  if (fase === 'girant') {
    // El número se decide al empezar a girar: la animación necesita saber dónde parar.
    const numero = Math.floor(Math.random() * 37)
    estado.resultat = { numero, color: colorDe(numero) }
  }
  if (fase === 'resultat') {
    estado.premis = {}
    for (const apuesta of estado.apostes) {
      const ganado = premio(apuesta, estado.resultat.numero)
      estado.premis[apuesta.jugadorId] = (estado.premis[apuesta.jugadorId] ?? 0) + ganado
    }
  }

  publicar()
  temporizador = setTimeout(() => pasarA(SIGUIENTE[fase]), DURACION[fase])
}

// Los demás jugadores de la ruleta apuestan una vez por ronda, en un momento al azar.
function programarBots() {
  const sesion = useSesionStore()
  const otros = useJugadoresStore().lista.filter((j) => j.zona === 'roulette' && j.id !== sesion.id)
  for (const jugador of otros) {
    if (Math.random() < 0.3) continue // no todos apuestan siempre
    const espera = 1000 + Math.random() * (DURACION.apostes - 3000)
    temporizadoresBots.push(
      setTimeout(() => {
        if (estado?.fase !== 'apostes') return
        const tipus = azar(['numero', 'color', 'paritat'])
        const valor = {
          numero: Math.floor(Math.random() * 37),
          color: azar(['vermell', 'negre']),
          paritat: azar(['parell', 'senar']),
        }[tipus]
        estado.apostes.push({
          jugadorId: jugador.id,
          nombre: jugador.nombre,
          color: jugador.color,
          tipus,
          valor,
          quantitat: azar(IMPORTES),
        })
        publicar()
      }, espera),
    )
  }
}

// Empieza a mandar rondas. Devuelve la función para pararlo (al levantarte de la mesa).
export function iniciarMesa() {
  detener()
  estado = { ronda: 0, fase: null, fiFase: 0, apostes: [], resultat: null, premis: {} }
  pasarA('apostes')
  return detener
}

function detener() {
  clearTimeout(temporizador)
  temporizadoresBots.forEach(clearTimeout)
  temporizadoresBots = []
  temporizador = null
  if (estado) useRuletaStore().vaciar()
  estado = null
}

// Igual que la respuesta (ACK) del servidor: { ok: true, saldo } o { ok: false, error }.
export async function apostar(apuesta) {
  const sesion = useSesionStore()
  if (estado?.fase !== 'apostes') return { ok: false, error: 'Les apostes estan tancades.' }
  const error = validar(apuesta, sesion.saldo)
  if (error) return { ok: false, error }

  const saldo = sesion.saldo - apuesta.quantitat
  estado.apostes.push({
    jugadorId: sesion.id,
    nombre: sesion.nombre,
    color: sesion.color,
    ...apuesta,
  })
  publicar()
  return { ok: true, saldo }
}
