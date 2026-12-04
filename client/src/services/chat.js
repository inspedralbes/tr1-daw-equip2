// Chat (JAN-07, depende de MIG-06).
//
// Protocolo PROPUESTO a Miguel (hay que confirmarlo con él):
//   cliente → servidor: 'enviarMissatge' { canal: 'general' | 'mesa', text }
//                       ACK { ok: true } | { ok: false, error }
//   servidor → clientes: 'missatgeXat' { id, canal, zona, autor: { id, nombre, color }, text, hora }
//     - 'general' se envía a todos los que están en el casino.
//     - 'mesa' solo a los de la misma zona (una sala de Socket.IO por zona).
//     - El servidor valida el texto (1-200 caracteres) y decide la zona: el cliente no la envía.
import { enviarMensaje as enviarAlServidor } from './socket'
import * as simulado from './chatSimulado' // ⚠️ PROVISIONAL hasta MIG-06

export const SIMULAR = true // ⚠️ PROVISIONAL: se borra (con el import de arriba) cuando llegue MIG-06

export const LONGITUD_MAXIMA = 200

// Devuelve { ok, error }. Nunca lanza: si el servidor no responde, lo convierte en error.
export async function enviarMensaje(canal, texto) {
  const limpio = texto.trim()
  if (limpio.length === 0) return { ok: false, error: 'El missatge és buit.' }
  if (limpio.length > LONGITUD_MAXIMA) {
    return { ok: false, error: `Màxim ${LONGITUD_MAXIMA} caràcters.` }
  }
  try {
    if (SIMULAR) return await simulado.enviar(canal, limpio)
    const respuesta = await enviarAlServidor(canal, limpio)
    return respuesta?.ok ? { ok: true } : { ok: false, error: respuesta?.error ?? 'No enviat.' }
  } catch {
    return { ok: false, error: 'El servidor no respon. Torna-ho a provar.' }
  }
}

// Solo para la simulación: arranca la conversación de prueba. Devuelve cómo pararla.
export function iniciarSimulacionChat() {
  if (!SIMULAR || !import.meta.env.DEV) return () => {}
  return simulado.iniciarConversacion()
}
