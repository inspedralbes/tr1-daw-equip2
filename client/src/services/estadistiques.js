// Ránking y estadísticas del perfil (JAN-12, depende de JOR-08).
//
// Rutas acordadas con el equipo; los campos de la respuesta hay que confirmarlos con Jordi:
//   GET /api/ranking                 (pública)
//     → 200 { ranquing: [{ posicio: 1, nom: 'clara', saldo: 3200, foto: null }, ...] }  (los 10 primeros)
//   GET /api/estadistiques/perfil    (Authorization: Bearer <token>)
//     → 200 { visites: 3, partides: 12, premiMaxim: 3600 }
//     · visites: filas de sessions_casino · partides: apostes del usuario · premiMaxim: MAX(apostes.premi)
//   Errores: 401 TOKEN_INVALID
import { peticion } from './api'
import { useSesionStore } from '@/stores/sesion'
import { useVisitaStore } from '@/stores/visita'

export const SIMULAR = true // ⚠️ PROVISIONAL: a false cuando llegue JOR-08

export const TOP = 10

// ⚠️ PROVISIONAL: los usuarios de prueba de la BD (docker/mysql/init/02-dades-prova.sql).
const USUARIOS_PRUEBA = [
  { nom: 'anna', saldo: 1500, foto: null },
  { nom: 'biel', saldo: 800, foto: null },
  { nom: 'clara', saldo: 3200, foto: null },
  { nom: 'dani', saldo: 50, foto: null },
  { nom: 'eva', saldo: 0, foto: null },
]

// Ordena por fichas (de más a menos), deja los 10 primeros y les pone la posición.
export function ordenarRanquing(usuarios) {
  return [...usuarios]
    .sort((a, b) => b.saldo - a.saldo || a.nom.localeCompare(b.nom, 'ca'))
    .slice(0, TOP)
    .map((u, i) => ({ ...u, posicio: i + 1 }))
}

// Lanza el ErrorApi de api.js si falla: la vista enseña el mensaje.
export async function obtenerRanquing() {
  if (SIMULAR) {
    // Yo con mi saldo de ahora (si estoy en la lista de prueba, sustituye a esa fila).
    const sesion = useSesionStore()
    const otros = USUARIOS_PRUEBA.filter((u) => u.nom !== sesion.nombre)
    const yo = sesion.autenticado
      ? [{ nom: sesion.nombre, saldo: sesion.saldo, foto: sesion.foto }]
      : []
    return ordenarRanquing([...otros, ...yo])
  }
  const { ranquing } = await peticion('/api/ranking')
  return ranquing
}

export async function obtenerEstadistiques(token) {
  if (SIMULAR) {
    // Solo sabemos lo de esta visita (store visita, JAN-10).
    const visita = useVisitaStore()
    return {
      visites: visita.hayVisita ? 1 : 0,
      partides: visita.totalPartidas,
      premiMaxim: null, // null = «encara no ho sabem»
    }
  }
  return await peticion('/api/estadistiques/perfil', { token })
}
