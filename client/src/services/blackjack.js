// Blackjack al client: només envia les jugades i guarda el que respon el servidor.
// Les cartes, el crupier i les fitxes els decideix el servidor (server/sockets/blackjack.js).
//
// Totes les funcions retornen { ok: true, ma } o { ok: false, error } i no llancen mai.
// ma = { taula, aposta, jugador: [{ valor, pal }], crupier: [{ valor, pal } | { amagada: true }],
//        puntsJugador, puntsCrupier, potDoblar, acabada,
//        resultat: null | 'blackjack' | 'guanya' | 'empat' | 'perd', premi }
import EVENTOS from './eventos'
import { emitirConRespuesta } from './socket'
import { useSesionStore } from '@/stores/sesion'

async function jugar(evento, datos = {}) {
  try {
    const respuesta = await emitirConRespuesta(evento, datos)
    if (!respuesta?.ok)
      return { ok: false, error: respuesta?.error ?? "No s'ha pogut fer la jugada." }
    // El saldo de la BD, després de restar l'aposta o de cobrar el premi.
    if (Number.isFinite(respuesta.saldo)) useSesionStore().actualitzarSaldo(respuesta.saldo)
    return { ok: true, ma: respuesta.ma }
  } catch {
    return { ok: false, error: 'El servidor no respon. Torna-ho a provar.' }
  }
}

// taula: 'blackjack_01' o 'blackjack_02' · aposta: d'1 a 100 fitxes
export function repartir(taula, aposta) {
  return jugar(EVENTOS.REPARTIR_BLACKJACK, { taula, aposta })
}

export function demanarCarta() {
  return jugar(EVENTOS.DEMANAR_CARTA_BLACKJACK)
}

export function plantarse() {
  return jugar(EVENTOS.PLANTARSE_BLACKJACK)
}

export function doblar() {
  return jugar(EVENTOS.DOBLAR_BLACKJACK)
}

// Text de cada resultat (per al panell).
export const TEXT_RESULTAT = {
  blackjack: 'Blackjack! Guanyes 3 a 2.',
  guanya: 'Guanyes!',
  empat: "Empat: recuperes l'aposta.",
  perd: 'Perds.',
}
