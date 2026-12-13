const assert = require('node:assert/strict');
const { test } = require('node:test');
const { jugadores } = require('../server/sockets/jugadores');
const { actualitzarParelles } = require('../server/sockets/proximitat');
const registrarSenyalitzacio = require('../senyalitzacio-webrtc');
const { coincidencies } = require('../db');

// Simulem només les sales i els esdeveniments que fa servir la senyalització.
function preparar(t) {
  const sockets = new Map();
  const rooms = new Map();
  const io = {
    sockets: { sockets, adapter: { rooms } },
    emit() {},
    to: id => sockets.get(id)
  };
  const actualitzar = () => actualitzarParelles(io, jugadores);
  t.after(() => {
    jugadores.clear();
    actualitzar();
  });

  function afegir(id, x) {
    const jugador = { id, x, y: 500, estado: 'casino', zona: 'bar' };
    jugadores.set(id, jugador);
    const socket = {
      id, jugador, rebuts: [], events: {},
      data: { usuari: { id, nom: id }, sessioCasinoId: id },
      on(event, funcio) { this.events[event] = funcio; },
      emit(event, dades) { this.rebuts.push({ event, dades }); },
      join(sala) {
        if (!rooms.has(sala)) rooms.set(sala, new Set());
        rooms.get(sala).add(id);
      },
      leave(sala) { rooms.get(sala).delete(id); },
      to() { return { emit() {} }; },
      entrar(sala = this.data.salaProximitat) {
        this.events['webrtc:join']({ sala, nom: id });
      }
    };
    sockets.set(id, socket);
    registrarSenyalitzacio(io, socket);
    return socket;
  }
  return { afegir, actualitzar, sockets };
}

test('JOR-07: entra a 100 px, manté la sala a 129 i surt a 130', t => {
  const { afegir, actualitzar } = preparar(t);
  const a = afegir('A', 100);
  const b = afegir('B', 201);
  actualitzar();
  assert.equal(a.rebuts.length, 0);
  b.jugador.x = 200;
  actualitzar();
  const sala = a.data.salaProximitat;
  assert.match(sala, /^bar-/);
  assert.equal(b.data.salaProximitat, sala);
  b.jugador.x = 229;
  actualitzar();
  assert.equal(a.rebuts.length, 1);
  b.jugador.x = 230;
  actualitzar();
  assert.equal(a.data.salaProximitat, null);
  assert.deepEqual(b.rebuts.at(-1), { event: 'webrtc:proximitat', dades: { sala: null } });
});

test('JOR-07: parelles independents, sala aliena, zona i desconnexió', t => {
  const { afegir, actualitzar, sockets } = preparar(t);
  const a = afegir('A', 100);
  const b = afegir('B', 180);
  const c = afegir('C', 110);
  const d = afegir('D', 190);
  actualitzar();
  assert.equal(a.data.salaProximitat, c.data.salaProximitat);
  assert.notEqual(a.data.salaProximitat, b.data.salaProximitat);
  b.entrar(a.data.salaProximitat);
  assert.equal(b.rebuts.at(-1).dades.codi, 'ZONA_INVALIDA');
  a.jugador.zona = null;
  actualitzar();
  assert.equal(c.data.salaProximitat, null);
  assert.equal(b.data.salaProximitat, d.data.salaProximitat);
  d.entrar();
  assert.ok(d.data.videoSala);
  sockets.delete(b.id);
  b.events.disconnect();
  assert.equal(d.data.videoSala, null);
});

test('JOR-07: valida la sala i la distància abans de cada unió i senyal', t => {
  const { afegir, actualitzar } = preparar(t);
  const a = afegir('A', 100);
  const b = afegir('B', 200);
  for (const sala of ['bar', 'bar-999', 'inventada']) {
    a.entrar(sala);
    assert.equal(a.rebuts.at(-1).dades.codi, 'ZONA_INVALIDA');
  }
  actualitzar();
  a.entrar();
  b.jugador.x = 230;
  b.entrar();
  assert.equal(b.rebuts.at(-1).dades.codi, 'ZONA_INVALIDA');
  b.jugador.x = 220;
  b.data.sessioCasinoId = null;
  b.entrar();
  const oferta = { to: 'B', sdp: { type: 'offer', sdp: 'v=0' } };
  a.events['webrtc:offer'](oferta);
  assert.equal(b.rebuts.at(-1).event, 'webrtc:offer');
  const total = b.rebuts.length;
  b.jugador.x = 230;
  a.events['webrtc:offer'](oferta);
  assert.equal(b.rebuts.length, total);
});

test('JOR-07: penjar tanca una sola coincidència i evita la retrucada immediata', async t => {
  const inici = t.mock.method(coincidencies, 'iniciarCoincidencia', () => {});
  const fi = t.mock.method(coincidencies, 'finalitzarCoincidencia', () => {});
  const { afegir, actualitzar } = preparar(t);
  const a = afegir('A', 100);
  const b = afegir('B', 120);
  actualitzar();
  const sala = a.data.salaProximitat;
  a.entrar();
  assert.equal(inici.mock.callCount(), 0);
  b.entrar();
  b.entrar();
  a.events['webrtc:leave']({ sala });
  actualitzar();
  assert.equal(a.data.videoSala, null);
  assert.equal(b.data.videoSala, null);
  assert.equal(b.data.salaProximitat, null);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(inici.mock.callCount(), 1);
  assert.equal(fi.mock.callCount(), 1);
  b.jugador.x = 230;
  actualitzar();
  b.jugador.x = 120;
  actualitzar();
  a.events['webrtc:leave']({ sala });
  assert.ok(a.data.salaProximitat);
  assert.notEqual(a.data.salaProximitat, sala);
});
