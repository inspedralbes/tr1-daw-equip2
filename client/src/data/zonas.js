// Zonas del casino (JAN-06).
//
// El `id` es el `name` de cada rectángulo de la capa «zones» del mapa de Tiled de Ricardo
// (public/assets/maps/casino.json). El servidor (MIG-05) usará los mismos ids, así que
// si Ricardo cambia un nombre en el mapa, hay que cambiarlo aquí también.
export const ZONAS = [
  { id: 'reception', nombre: 'Recepció', icono: '🛎️' },
  { id: 'bar', nombre: 'Bar', icono: '🍸' },
  { id: 'roulette', nombre: 'Ruleta', icono: '🎡' },
  { id: 'blackjack', nombre: 'Blackjack', icono: '🃏' },
  { id: 'slots', nombre: 'Escurabutxaques', icono: '🎰' },
]

// Cuando un jugador no está en ninguna zona (zona === null), está caminando por la sala.
const SIN_ZONA = { id: null, nombre: 'Passadís', icono: '🚶' }

export function buscarZona(id) {
  return ZONAS.find((z) => z.id === id) ?? SIN_ZONA
}
