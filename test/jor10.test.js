const assert = require('node:assert/strict');
const { test } = require('node:test');
const { once } = require('node:events');
const { createServer } = require('node:http');
const { Server } = require('socket.io');
const { io: connectar } = require('socket.io-client');
const registrar = require('../senyalitzacio-webrtc');
const { jugadores } = require('../server/sockets/jugadores');
const { actualitzarParelles } = require('../server/sockets/proximitat');
const { crearGestorReconexion } = require('../server/sockets/reconexion');

test('JOR-10: recuperar abans i després del límit o amb el gestor reiniciat', () => {
  let ara = 0;
  const gestor = crearGestorReconexion({
    ahora: () => ara, programar: () => null, cancelar: () => {}
  });
  let expiracions = 0;
  for (const id of [1, 2, 3]) {
    gestor.desconectar(id, { zona: 'roulette' }, () => { expiracions++; });
  }
  ara = 29000;
  assert.equal(gestor.recuperar(1).zona, 'roulette');
  assert.equal(crearGestorReconexion().recuperar(3), null);
  ara = 31000;
  assert.equal(gestor.recuperar(2), null);
  assert.equal(expiracions, 1);
});

async function preparar(t) {
  const server = createServer();
  const io = new Server(server);
  const clients = [];
  io.on('connection', socket => {
    const { nom, zona, x } = socket.handshake.auth;
    socket.data.usuari = { nom };
    jugadores.set(socket.id, { id: socket.id, estado: 'casino', zona, x, y: 500 });
    registrar(io, socket);
    socket.on('disconnect', () => jugadores.delete(socket.id));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    clients.forEach(client => client.disconnect());
    await io.close();
    jugadores.clear();
    actualitzarParelles(io, jugadores);
  });
  async function afegir(zona, x) {
    const nom = 'Prova' + clients.length;
    const client = connectar('http://127.0.0.1:' + server.address().port, {
      auth: { nom, zona, x }, reconnection: false, forceNew: true
    });
    clients.push(client);
    await once(client, 'connect');
    client.entrar = async (sala = zona, resposta = 'webrtc:peers') => {
      const rebut = once(client, resposta);
      client.emit('webrtc:join', { sala, nom });
      return (await rebut)[0];
    };
    return client;
  }
  return { afegir, clients, io };
}

test('JOR-10: sis places, setè rebutjat, tall de transport i substitució', { timeout: 8000 }, async t => {
  const { afegir, clients, io } = await preparar(t);
  for (let i = 0; i < 6; i++) {
    const client = await afegir('roulette');
    const { peers } = await client.entrar();
    assert.deepEqual(peers.map(p => p.id), clients.slice(0, i).map(c => c.id));
  }
  const sete = await afegir('roulette');
  assert.equal((await sete.entrar('roulette', 'webrtc:error')).codi, 'SALA_PLENA');
  const id = clients[0].id;
  const avisos = clients.slice(1, 6).map(c => once(c, 'webrtc:peer-left'));
  clients[0].io.engine.close();
  for (const [avis] of await Promise.all(avisos)) assert.equal(avis.id, id);
  assert.equal((await sete.entrar()).peers.length, 5);
  assert.equal(io.sockets.adapter.rooms.get('video:roulette').size, 6);
});

test('JOR-10: dues parelles del bar, aïllament i senyals incorrectes', { timeout: 8000 }, async t => {
  const { afegir, clients, io } = await preparar(t);
  for (const x of [100, 150, 320, 350]) await afegir('bar', x);
  const sales = clients.map(c => once(c, 'webrtc:proximitat'));
  actualitzarParelles(io, jugadores);
  const [[{ sala: a }], , [{ sala: b }]] = await Promise.all(sales);
  assert.notEqual(a, b);
  const [un, dos, tres, quatre] = clients;
  assert.equal((await tres.entrar(a, 'webrtc:error')).codi, 'ZONA_INVALIDA');
  await un.entrar(a);
  await dos.entrar(a);
  await tres.entrar(b);
  await quatre.entrar(b);
  const sdp = { type: 'offer', sdp: 'v=0' };
  const rebut = once(tres, 'webrtc:offer');
  un.emit('webrtc:offer', { to: tres.id, sdp });
  const error = once(un, 'webrtc:error');
  un.emit('webrtc:offer', { to: dos.id, sdp: null });
  assert.equal((await error)[0].codi, 'DADES_INVALIDES');
  quatre.emit('webrtc:offer', { to: tres.id, sdp });
  assert.equal((await rebut)[0].from, quatre.id);
  const final = once(dos, 'webrtc:proximitat');
  un.emit('webrtc:leave', { sala: a });
  assert.equal((await final)[0].sala, null);
  assert.equal(io.sockets.adapter.rooms.get('video:' + b).size, 2);
});
