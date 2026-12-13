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

// Cargamos las mesas de ruleta desde los objetos interactivos del mapa.
const capaInteractius = obtenerCapa('interactives');

if (!capaInteractius) {
  throw new Error('No existe la capa interactives en el mapa.');
}

const RADIO_MESA_RULETA = 100;

const MESAS_RULETA = capaInteractius.objects
  .filter(objeto => {
    const propiedades = obtenerPropiedades(objeto);
    return propiedades.tipus === 'roulette';
  })
  .map(objeto => ({
    id: objeto.name,
    x: objeto.x,
    y: objeto.y
  }));

if (MESAS_RULETA.length === 0) {
  throw new Error('No se han encontrado mesas de ruleta en el mapa.');
}

const objetoCaja = capaInteractius.objects.find(objeto => {
  const propiedades = obtenerPropiedades(objeto);
  return objeto.name === 'caixa' && propiedades.tipus === 'caixa';
});

if (!objetoCaja) {
  throw new Error('No se ha encontrado el punto de la caja en el mapa.');
}

const PUNTO_CAJA = { x: objetoCaja.x, y: objetoCaja.y };
const RADIO_CAJA = 48;

function estaCercaCaja(x, y) {
  return Number.isFinite(x) &&
    Number.isFinite(y) &&
    Math.hypot(x - PUNTO_CAJA.x, y - PUNTO_CAJA.y) <= RADIO_CAJA;
}

// La barra del bar: el rectángulo de delante del mostrador donde se pide (objeto «barra»).
const objetoBarra = capaInteractius.objects.find(objeto => {
  const propiedades = obtenerPropiedades(objeto);
  return objeto.name === 'barra' && propiedades.tipus === 'barra';
});

if (!objetoBarra) {
  throw new Error('No se ha encontrado la barra del bar en el mapa.');
}

const ZONA_BARRA = {
  x: objetoBarra.x,
  y: objetoBarra.y,
  ancho: objetoBarra.width,
  alto: objetoBarra.height
};

// Un poco de margen: la posición del servidor llega con algo de retraso.
const MARGEN_BARRA = 16;

function estaCercaBarra(x, y) {
  return Number.isFinite(x) &&
    Number.isFinite(y) &&
    x >= ZONA_BARRA.x - MARGEN_BARRA &&
    x <= ZONA_BARRA.x + ZONA_BARRA.ancho + MARGEN_BARRA &&
    y >= ZONA_BARRA.y - MARGEN_BARRA &&
    y <= ZONA_BARRA.y + ZONA_BARRA.alto + MARGEN_BARRA;
}

// Devuelve la mesa más cercana si el jugador está dentro de su radio.
function obtenerMesaRuleta(x, y) {
  let mesaCercana = null;
  let distanciaMinima = RADIO_MESA_RULETA;

  for (const mesa of MESAS_RULETA) {
    const distancia = Math.hypot(
      x - mesa.x,
      y - mesa.y
    );

    if (distancia <= distanciaMinima) {
      distanciaMinima = distancia;
      mesaCercana = mesa.id;
    }
  }

  return mesaCercana;
}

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

// Punto de reserva en el pasillo de encima de la recepción: si la recepción
// está llena, el jugador aparece aquí en vez de quedarse fuera del casino.
// Es opcional: si no está en el mapa, vale null.
const puntoPasillo = capaSpawn.objects.find(
  objeto => objeto.name === 'spawnPassadis'
);

const SPAWN_PASILLO = puntoPasillo
  ? { x: puntoPasillo.x, y: puntoPasillo.y }
  : null;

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
  SPAWN_PASILLO,
  MESAS_RULETA,
  PUNTO_CAJA,
  RADIO_CAJA,
  estaCercaCaja,
  ZONA_BARRA,
  estaCercaBarra,
  obtenerZona,
  obtenerMesaRuleta,
  posicionValida
};
