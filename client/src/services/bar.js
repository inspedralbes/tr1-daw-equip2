import EVENTOS from './eventos'
import { emitirConRespuesta } from './socket'

// La carta del bar, només per pintar-la. El preu que compta és el del servidor
// (server/sockets/bar.js): si en canvies un, canvia'l als dos llocs.
// text: com es diu en una frase («Aquí tens una cervesa», «l'Anna s'ha pres un còctel»)
export const CARTA = [
  { id: 'refresc', nom: 'Refresc', text: 'un refresc', icona: '🥤', preu: 3 },
  { id: 'cervesa', nom: 'Cervesa', text: 'una cervesa', icona: '🍺', preu: 5 },
  { id: 'coctel', nom: 'Còctel', text: 'un còctel', icona: '🍸', preu: 15 },
  { id: 'xampany', nom: 'Xampany', text: 'una ampolla de xampany', icona: '🍾', preu: 50 },
]

export async function demanarBeguda(producte) {
  try {
    const resposta = await emitirConRespuesta(EVENTOS.DEMANAR_BEGUDA, { producte })
    if (!resposta?.ok) {
      return { ok: false, error: resposta?.error ?? 'No s’ha pogut servir la beguda.' }
    }
    if (!Number.isInteger(resposta.saldo)) {
      return { ok: false, error: 'El servidor no ha confirmat el saldo actualitzat.' }
    }
    return resposta
  } catch {
    return { ok: false, error: 'No s’ha pogut contactar amb el servidor.' }
  }
}
