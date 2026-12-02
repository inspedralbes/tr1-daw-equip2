// Zonas del casino, basadas en la capa "zones" del mapa de Tiled.
const ZONAS = [
  { nombre: 'roulette', x: 48, y: 64, ancho: 496, alto: 288, capacidad: 6 },
  { nombre: 'blackjack', x: 736, y: 64, ancho: 496, alto: 288, capacidad: 6 },
  { nombre: 'bar', x: 48, y: 480, ancho: 400, alto: 384, capacidad: 8 },
  { nombre: 'slots', x: 832, y: 480, ancho: 400, alto: 384, capacidad: 10 },
  { nombre: 'reception', x: 480.8666, y: 686.5889, ancho: 320, alto: 208, capacidad: 10 }
];

const SPAWN = { x: 640, y: 864 };
const ANCHO_MAPA = 1280;
const ALTO_MAPA = 960;

// Devuelve la zona en la que está una posición, o null si está fuera de una zona.
function obtenerZona(x, y) {
  return ZONAS.find(zona =>
    x >= zona.x &&
    x <= zona.x + zona.ancho &&
    y >= zona.y &&
    y <= zona.y + zona.alto
  ) || null;
}

function posicionValida(x, y) {
  return Number.isFinite(x) &&
    Number.isFinite(y) &&
    x >= 0 && x <= ANCHO_MAPA &&
    y >= 0 && y <= ALTO_MAPA;
}

module.exports = {
  ZONAS,
  SPAWN,
  obtenerZona,
  posicionValida
};
