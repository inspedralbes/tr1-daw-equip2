// Ruleta (JAN-09, depende de MIG-09; la animación es RIC-09).
//
// Protocolo PROPUESTO a Miguel y Ricardo (hay que confirmarlo con ellos):
//   cliente → servidor: 'apostarRuleta' { tipus: 'numero'|'color'|'paritat', valor, quantitat }
//                       ACK { ok: true, saldo } | { ok: false, error }
//   servidor → los de la mesa: 'estatRuleta' { ronda, fase, fiFase, apostes, resultat, premis }
//     (el estado ENTERO, ver stores/ruleta.js). Se manda:
//       - en cada cambio de fase y cada vez que alguien apuesta;
//       - al que se sienta en la mesa (zona 'roulette'), aunque sea a mitad de ronda.
//     El número lo decide el servidor al empezar 'girant'. Valida las apuestas contra el saldo,
//     resta lo apostado al apostar y suma los premios al acabar (y lo guarda: JOR-08).
//   Vue → Phaser (bus): 'ruleta:estat' con el mismo objeto, para que la ruleta gire (RIC-09).
import { apostarRuleta } from './socket'
import * as simulado from './ruletaSimulada' // ⚠️ PROVISIONAL hasta MIG-09
import { validar } from '@/data/ruleta'
import { useSesionStore } from '@/stores/sesion'
import { useRuletaStore } from '@/stores/ruleta'

export const SIMULAR = true // ⚠️ PROVISIONAL: se borra (con el import de arriba) cuando llegue MIG-09

// Devuelve { ok, error }. Nunca lanza.
export async function apostar(apuesta) {
  const sesion = useSesionStore()
  const error = validar(apuesta, sesion.saldo)
  if (error) return { ok: false, error }

  try {
    const respuesta = SIMULAR ? await simulado.apostar(apuesta) : await apostarRuleta(apuesta)
    if (!respuesta?.ok) return { ok: false, error: respuesta?.error ?? "No s'ha pogut apostar." }
    sesion.actualitzarSaldo(respuesta.saldo) // el servidor ya ha restado lo apostado
    return { ok: true }
  } catch {
    return { ok: false, error: 'El servidor no respon. Torna-ho a provar.' }
  }
}

// Al sentarse en la mesa. Devuelve la función para cuando te levantas.
// Con el servidor real no hay que pedir nada: él sabe tu zona y te manda el estado.
export function sentarse() {
  if (SIMULAR && import.meta.env.DEV) return simulado.iniciarMesa()
  return () => useRuletaStore().vaciar()
}
