// Chat (JAN-07). El servidor es server/sockets/chat.js (MIG-06).
//
// Protocolo (shared/protocol-v1.md, apartados 3.8 y 3.9):
//   cliente → servidor: 'enviarMissatge' { canal: 'general' | 'mesa', text }
//                       ACK { ok: true } | { ok: false, error }
//   servidor → clientes: 'missatgeXat' { id, canal, zona, autor: { id, nombre, color }, text, hora }
//     - 'general' se envía a todos los que están en el casino.
//     - 'mesa' solo a los de la misma zona.
//     - El servidor valida el texto (1-200 caracteres), limita a 5 mensajes cada 5 segundos
//       y decide la zona: el cliente no la envía.
import { enviarMensaje as enviarAlServidor } from './socket'

export const LONGITUD_MAXIMA = 200

// Devuelve { ok, error }. Nunca lanza: si el servidor no responde, lo convierte en error.
export async function enviarMensaje(canal, texto) {
  const limpio = texto.trim()
  if (limpio.length === 0) return { ok: false, error: 'El missatge és buit.' }
  if (limpio.length > LONGITUD_MAXIMA) {
    return { ok: false, error: `Màxim ${LONGITUD_MAXIMA} caràcters.` }
  }
  try {
    const respuesta = await enviarAlServidor(canal, limpio)
    return respuesta?.ok ? { ok: true } : { ok: false, error: respuesta?.error ?? 'No enviat.' }
  } catch {
    return { ok: false, error: 'El servidor no respon. Torna-ho a provar.' }
  }
}
