// Catálogo de avatares y colores que se pueden elegir en la Entrada (JAN-02).
//
// El `id` es lo que se envía al servidor y el nombre del personaje en Phaser: cada avatar
// tiene su hoja en public/assets/sprites/personatges/<id>.png (personajes LPC, créditos en
// CREDITS.md de esa carpeta). Si añades un avatar, añade también su hoja.
// Formato del id que acepta el servidor: minúsculas, números y guiones (máx. 30).
export const AVATARES = [
  { id: 'avatar-1', nombre: 'Elegant', emoji: '🎩' },
  { id: 'avatar-2', nombre: 'Jugador de cartes', emoji: '🃏' },
  { id: 'avatar-3', nombre: 'Afortunat', emoji: '🍀' },
  { id: 'avatar-4', nombre: 'VIP', emoji: '💎' },
]

// Paleta cerrada: más fácil de validar que un selector libre y siempre combina con el tema.
// Formato que acepta el servidor: '#' + 6 dígitos hexadecimales.
export const COLORES = [
  { valor: '#d4a017', nombre: 'Daurat' },
  { valor: '#b3261e', nombre: 'Vermell' },
  { valor: '#2e86de', nombre: 'Blau' },
  { valor: '#27ae60', nombre: 'Verd' },
  { valor: '#8e44ad', nombre: 'Lila' },
  { valor: '#e67e22', nombre: 'Taronja' },
]

// Hoja del personaje de un avatar (la usan Phaser y el selector de la Entrada)
export function urlPersonatge(id) {
  return `/assets/sprites/personatges/${id}.png`
}

// Busca un avatar por su id. Si no existe (p. ej. un id nuevo que aún no está en el catálogo),
// devuelve uno genérico para que la interfaz no se rompa (JAN-03).
const AVATAR_DESCONEGUT = { id: null, nombre: 'Desconegut', emoji: '❔' }

export function buscarAvatar(id) {
  return AVATARES.find((a) => a.id === id) ?? AVATAR_DESCONEGUT
}
