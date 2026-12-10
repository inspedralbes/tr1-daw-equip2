// Resumen de la visita al casino (JAN-10, depende de JOR-08).
//
// Ruta acordada con el equipo; los campos de la respuesta hay que confirmarlos con Jordi:
//   GET /api/estadistiques/resum   (Authorization: Bearer <token>)
//   → 200 { entrada_el, sortida_el, companys: ['biel', ...],
//           partides: { ruleta: 2, escurabutxaques: 5 }, balanc: -120 }
//     de la ÚLTIMA visita (tabla sessions_casino, coincidencies, apostes).
//   → 404 SENSE_VISITES si aún no ha entrado nunca · 401 TOKEN_INVALID
//
// Mientras no exista, el resumen sale de lo que ha apuntado el propio cliente (store visita).
import { peticion } from './api'
import { useVisitaStore } from '@/stores/visita'

export const SIMULAR = true // ⚠️ PROVISIONAL: a false cuando llegue JOR-08

// Devuelve { minutos, companeros, partidas, balance } o null si no hay ninguna visita.
// Nunca lanza: si el servidor falla, devuelve lo que sabe el cliente.
export async function obtenerResum(token) {
  const visita = useVisitaStore()
  const local = visita.hayVisita
    ? {
        minutos: visita.minutos,
        companeros: visita.listaCompaneros,
        partidas: { ...visita.partidas },
        balance: visita.balance,
      }
    : null

  if (SIMULAR) return local

  try {
    const datos = await peticion('/api/estadistiques/resum', { token })
    const fin = datos.sortida_el ? new Date(datos.sortida_el) : new Date()
    return {
      minutos: Math.max(0, Math.round((fin - new Date(datos.entrada_el)) / 60000)),
      companeros: datos.companys,
      partidas: datos.partides,
      balance: datos.balanc,
    }
  } catch {
    return local
  }
}
