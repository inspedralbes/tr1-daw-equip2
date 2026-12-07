const fs = require('fs');
const path = require('path');

// Leemos el mapa original de Tiled.
const rutaMapa = path.join(
  __dirname,
  '../client/public/assets/maps/casino.json'
);

const mapa = JSON.parse(fs.readFileSync(rutaMapa, 'utf8'));

function obtenerCapa(nombre) {
  return mapa.layers.find(capa => capa.name === nombre);
}

function obtenerPropiedades(objeto) {
  const propiedades = {};

  for (const propiedad of objeto.properties || []) {
    propiedades[propiedad.name] = propiedad.value;
  }

  return propiedades;
}

// Cargamos las zonas directamente desde el mapa.
const capaZonas = obtenerCapa('zones');

if (!capaZonas) {
  throw new Error('No existe la capa zones en el mapa.');
}

const ZONAS = capaZonas.objects.map(objeto => {
  const propiedades = obtenerPropiedades(objeto);

  return {
    nombre: objeto.name,
    x: objeto.x,
    y: objeto.y,
    ancho: objeto.width,
    alto: objeto.height,
    capacidad: propiedades.capacitat,
    nomSala: propiedades.nomSala,
    tipo: propiedades.tipus
  };
});

// Cargamos el punto de aparición desde el mapa.
const capaSpawn = obtenerCapa('spawn');

if (!capaSpawn) {
  throw new Error('No existe la capa spawn en el mapa.');
}

const puntoSpawn = capaSpawn.objects.find(
  objeto => objeto.name === 'playerSpawn'
);

if (!puntoSpawn) {
  throw new Error('No existe playerSpawn en el mapa.');
}

const SPAWN = {
  x: puntoSpawn.x,
  y: puntoSpawn.y
};

const ANCHO_MAPA = mapa.width * mapa.tilewidth;
const ALTO_MAPA = mapa.height * mapa.tileheight;

// Devuelve la zona en la que está una posición, o null si está fuera.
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
