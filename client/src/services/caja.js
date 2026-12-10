import EVENTOS from './eventos'
import { emitirConRespuesta } from './socket'

export async function reclamarRecargaCaja() {
  try {
    const respuesta = await emitirConRespuesta(EVENTOS.RECLAMAR_RECARGA_CAJA, {})
    if (!respuesta?.ok) {
      return {
        ok: false,
        error: respuesta?.error ?? 'No s’ha pogut fer la recàrrega.'
      }
    }

    if (!Number.isInteger(respuesta.saldo) || !Number.isInteger(respuesta.fichas)) {
      return { ok: false, error: 'El servidor no ha confirmat el saldo actualitzat.' }
    }

    return respuesta
  } catch {
    return { ok: false, error: 'No s’ha pogut contactar amb el servidor.' }
  }
}
