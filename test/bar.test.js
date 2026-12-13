// Proves de la barra del bar: consumicions simbòliques pagades amb fitxes.
// No cal BD: el cobrament i el jugador es passen com a opcions.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { errors } = require('../db');
const EVENTOS = require('../shared/eventos');
const { configurarBar, CARTA } = require('../server/sockets/bar');
const { ZONA_BARRA } = require('../shared/zonas');

// Un io i un socket de mentida: guarden el que s'envia
function crearEntorn(usuari = { id: 8 }) {
  const emesos = [];
  const io = { emit: (esdeveniment, dades) => emesos.push({ esdeveniment, dades }) };
  const listeners = new Map();
  const socket = {
    id: 'socket-bar',
    data: usuari ? { usuari } : {},
    on: (esdeveniment, handler) => listeners.set(esdeveniment, handler),
    demanar: (datos) => new Promise((resolve) => listeners.get(EVENTOS.DEMANAR_BEGUDA)(datos, resolve)),
  };
  return { io, socket, emesos };
}

// Al mig de la barra, o fora (a la dreta del bar)
const aLaBarra = () => ({
  estado: 'casino',
  nombre: 'Anna',
  x: ZONA_BARRA.x + ZONA_BARRA.ancho / 2,
  y: ZONA_BARRA.y + ZONA_BARRA.alto / 2,
});
const lluny = () => ({ ...aLaBarra(), x: ZONA_BARRA.x + ZONA_BARRA.ancho + 100 });

test('a la barra, una cervesa costa 5 fitxes i tothom veu que te l\'has pres', async () => {
  const { io, socket, emesos } = crearEntorn();
  const cobraments = [];
  configurarBar(io, socket, {
    buscarJugador: aLaBarra,
    ajustarSaldo: async (id, delta) => { cobraments.push({ id, delta }); return 95; },
  });

  const resposta = await socket.demanar({ producte: 'cervesa' });
  assert.deepEqual(resposta, { ok: true, producte: 'cervesa', saldo: 95 });
  assert.deepEqual(cobraments, [{ id: 8, delta: -CARTA.cervesa.preu }]);
  assert.equal(CARTA.cervesa.preu, 5);
  assert.deepEqual(emesos, [{
    esdeveniment: EVENTOS.BEGUDA_SERVIDA,
    dades: { id: 'socket-bar', nombre: 'Anna', producte: 'cervesa', icona: '🍺' },
  }]);
});

test('fora de la barra, sense compte o amb un producte inventat no es cobra res', async () => {
  let cobraments = 0;
  const ajustarSaldo = async () => { cobraments++; return 0; };

  const fora = crearEntorn();
  configurarBar(fora.io, fora.socket, { buscarJugador: lluny, ajustarSaldo });
  assert.equal((await fora.socket.demanar({ producte: 'cervesa' })).error, 'Has d’estar a la barra del bar.');

  const anonim = crearEntorn(null);
  configurarBar(anonim.io, anonim.socket, { buscarJugador: aLaBarra, ajustarSaldo });
  assert.equal((await anonim.socket.demanar({ producte: 'cervesa' })).ok, false);

  // El preu el posa el servidor: no s'accepta cap altre camp
  const trampa = crearEntorn();
  configurarBar(trampa.io, trampa.socket, { buscarJugador: aLaBarra, ajustarSaldo });
  assert.equal((await trampa.socket.demanar({ producte: 'whisky' })).ok, false);
  assert.equal((await trampa.socket.demanar({ producte: 'cervesa', preu: 0 })).ok, false);
  assert.equal((await trampa.socket.demanar({ producte: 'toString' })).ok, false);
  assert.equal((await trampa.socket.demanar(null)).ok, false);

  assert.equal(cobraments, 0);
  assert.equal(fora.emesos.length + anonim.emesos.length + trampa.emesos.length, 0);
});

test('sense prou fitxes no se serveix res i es pot tornar a demanar de seguida', async () => {
  const { io, socket, emesos } = crearEntorn();
  let saldo = 3;
  configurarBar(io, socket, {
    buscarJugador: aLaBarra,
    ajustarSaldo: async (id, delta) => {
      if (saldo + delta < 0) throw new errors.SaldoInsuficient(saldo, delta);
      saldo += delta;
      return saldo;
    },
  });

  assert.deepEqual(await socket.demanar({ producte: 'cervesa' }), { ok: false, error: 'No tens prou fitxes.' });
  assert.equal(emesos.length, 0);
  // El refresc (3) sí que el pot pagar, sense esperar
  assert.deepEqual(await socket.demanar({ producte: 'refresc' }), { ok: true, producte: 'refresc', saldo: 0 });
});

test('dues begudes seguides: la segona ha d\'esperar una mica', async () => {
  const { io, socket } = crearEntorn();
  configurarBar(io, socket, { buscarJugador: aLaBarra, ajustarSaldo: async () => 100 });

  assert.equal((await socket.demanar({ producte: 'refresc' })).ok, true);
  const segona = await socket.demanar({ producte: 'refresc' });
  assert.equal(segona.ok, false);
  assert.match(segona.error, /cambrer/);
});
