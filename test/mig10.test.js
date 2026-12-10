const assert = require('node:assert/strict');
const { test } = require('node:test');
const EVENTOS = require('../shared/eventos');
const { configurarJugadores, jugadores } = require('../server/sockets/jugadores');
const { crearGestorReconexion, DURACION_GRACIA_MS } = require('../server/sockets/reconexion');

function crearRelojFalso() {
  let siguienteId = 0;
  let ahora = 0;
  const tareas = new Map();

  return {
    tareas,
    ahora: () => ahora,
    avanzar(demora) {
      ahora += demora;
    },
    programar(callback, demora) {
      const id = ++siguienteId;
      tareas.set(id, { callback, demora, vence: ahora + demora, cancelada: false });
      return id;
    },
    cancelar(id) {
      const tarea = tareas.get(id);
      if (tarea) tarea.cancelada = true;
    },
    async ejecutar(id, avanzarReloj = true) {
      const tarea = tareas.get(id);
      if (avanzarReloj && tarea) ahora = Math.max(ahora, tarea.vence);
      return tarea?.callback();
    }
  };
}

function crearSocket(id, usuarioId, nombre) {
  const escuchas = new Map();
  const emitidos = [];

  return {
    id,
    connected: true,
    data: { usuari: { id: usuarioId, nom: nombre } },
    emitidos,
    on(evento, handler) {
      escuchas.set(evento, handler);
    },
    emit(evento, datos) {
      emitidos.push({ evento, datos });
    },
    async recibir(evento, ...datos) {
      const handler = escuchas.get(evento);
      assert.ok(handler, `No hay handler para ${evento}`);
      return handler(...datos);
    }
  };
}

function crearIo() {
  const emitidos = [];
  return {
    emitidos,
    sockets: { sockets: new Map(), adapter: { rooms: new Map() } },
    emit(evento, datos) {
      emitidos.push({ destinatario: 'todos', evento, datos });
    },
    to(destinatario) {
      return {
        emit(evento, datos) {
          emitidos.push({ destinatario, evento, datos });
        }
      };
    }
  };
}

function configurar(io, socket, opciones) {
  configurarJugadores(io, socket, {
    buscarUsuario: async () => ({ foto: null }),
    ...opciones
  });
  io.sockets.sockets.set(socket.id, socket);
}

async function registrar(socket, datos = {}) {
  let respuesta;
  await socket.recibir(EVENTOS.REGISTRAR_JUGADOR, {
    avatar: 'avatar-1',
    color: '#d4a017',
    ...datos
  }, (valor) => { respuesta = valor; });
  return respuesta;
}

function nombreUnico(id) {
  return `Jugador${id}`;
}

test('el gestor conserva el estado 30 segundos y una expiración antigua no elimina la nueva', async () => {
  const reloj = crearRelojFalso();
  const expirados = [];
  const gestor = crearGestorReconexion({
    programar: reloj.programar,
    cancelar: reloj.cancelar,
    ahora: reloj.ahora
  });

  gestor.desconectar(41, { posicion: 1 }, (id, estado) => expirados.push([id, estado]));
  assert.equal(reloj.tareas.get(1).demora, DURACION_GRACIA_MS);

  const primera = gestor.recuperar(41);
  assert.equal(primera.posicion, 1);
  gestor.desconectar(41, { posicion: 2 }, (id, estado) => expirados.push([id, estado]));

  await reloj.ejecutar(1, false);
  assert.equal(gestor.obtener(41).posicion, 2);
  assert.equal(expirados.length, 0);

  await reloj.ejecutar(2);
  assert.equal(gestor.obtener(41), null);
  assert.equal(expirados.length, 1);
  assert.equal(expirados[0][0], 41);
  assert.equal(expirados[0][1].posicion, 2);

  gestor.desconectar(42, { posicion: 3 }, (id) => expirados.push([id]));
  reloj.avanzar(DURACION_GRACIA_MS);
  assert.equal(gestor.obtener(42), null);
  assert.equal(expirados[1][0], 42);
  await reloj.ejecutar(3, false);
  assert.equal(expirados.length, 2);
});

test('recupera identidad, posición, mesa y mano sin duplicar al jugador', async () => {
  const reloj = crearRelojFalso();
  const gestor = crearGestorReconexion({
    programar: reloj.programar,
    cancelar: reloj.cancelar,
    ahora: reloj.ahora
  });
  const io = crearIo();
  const usuarioId = 51001;
  const nombre = nombreUnico(usuarioId);
  const manoBlackjack = { taula: 'blackjack_02', jugador: [{ valor: 'A', pal: '♠' }] };
  const opciones = {
    gestorReconexion: gestor,
    finalizarSesion: async () => {},
    obtenerManoBlackjack: () => manoBlackjack
  };
  const socketAntiguo = crearSocket('socket-antiguo', usuarioId, nombre);
  configurar(io, socketAntiguo, opciones);

  assert.equal((await registrar(socketAntiguo)).ok, true);
  const jugador = jugadores.get(socketAntiguo.id);
  Object.assign(jugador, {
    estado: 'casino',
    x: 720,
    y: 430,
    zona: 'roulette',
    direccio: 'esquerra'
  });
  socketAntiguo.data.sessioCasinoId = 91;
  socketAntiguo.connected = false;
  await socketAntiguo.recibir('disconnect', 'transport close');

  assert.equal(jugador.reconectando, true);
  assert.equal(jugadores.get(socketAntiguo.id), jugador);
  assert.ok(io.emitidos.some(({ evento, datos }) =>
    evento === EVENTOS.JUGADOR_ACTUALIZADO &&
    datos.id === socketAntiguo.id &&
    datos.reconectando
  ));

  const socketNou = crearSocket('socket-nou', usuarioId, nombre);
  configurar(io, socketNou, opciones);
  const resposta = await registrar(socketNou);

  assert.equal(resposta.ok, true);
  assert.equal(resposta.recuperado, true);
  assert.equal(resposta.jugador.id, socketNou.id);
  assert.equal(resposta.jugador.x, 720);
  assert.equal(resposta.jugador.y, 430);
  assert.equal(resposta.jugador.zona, 'roulette');
  assert.equal(resposta.jugador.reconectando, false);
  assert.deepEqual(resposta.manoBlackjack, manoBlackjack);
  assert.equal(socketNou.data.sessioCasinoId, 91);
  assert.equal(jugadores.has(socketAntiguo.id), false);
  assert.equal(jugadores.get(socketNou.id), jugador);
  assert.equal([...jugadores.values()].filter((item) => item.nombre === nombre).length, 1);

  const respuestaRepetida = await registrar(socketNou, { recuperar: true });
  assert.equal(respuestaRepetida.ok, true);
  assert.equal(respuestaRepetida.jugador.id, socketNou.id);

  const socketDuplicado = crearSocket('socket-duplicat', usuarioId, nombre);
  configurar(io, socketDuplicado, opciones);
  assert.equal((await registrar(socketDuplicado)).ok, false);

  await reloj.ejecutar(1);
  assert.equal(jugadores.get(socketNou.id), jugador);

  socketNou.connected = false;
  await socketNou.recibir('disconnect', 'client namespace disconnect');
  assert.equal(jugadores.has(socketNou.id), false);
});

test('una identidad distinta no puede reclamar al jugador y la expiración lo elimina', async () => {
  const reloj = crearRelojFalso();
  const gestor = crearGestorReconexion({
    programar: reloj.programar,
    cancelar: reloj.cancelar,
    ahora: reloj.ahora
  });
  const io = crearIo();
  const usuarioId = 52001;
  const nombre = nombreUnico(usuarioId);
  const finalizadas = [];
  const limpiados = [];
  const opciones = {
    gestorReconexion: gestor,
    finalizarSesion: async (id) => finalizadas.push(id),
    alExpirar: (id) => limpiados.push(id)
  };
  const observador = crearSocket('socket-observador', 52003, nombreUnico(52003));
  configurar(io, observador, opciones);
  assert.equal((await registrar(observador)).ok, true);

  const socket = crearSocket('socket-pendiente', usuarioId, nombre);
  configurar(io, socket, opciones);
  assert.equal((await registrar(socket)).ok, true);

  const jugador = jugadores.get(socket.id);
  jugador.estado = 'casino';
  jugador.zona = 'blackjack';
  socket.data.sessioCasinoId = 92;
  socket.connected = false;
  await socket.recibir('disconnect', 'ping timeout');

  const otroUsuario = crearSocket('socket-ajeno', 52002, nombreUnico(52002));
  configurar(io, otroUsuario, opciones);
  const respuestaAjena = await registrar(otroUsuario, {
    recuperar: true,
    id: 'socket-pendiente'
  });
  assert.equal(respuestaAjena.ok, false);
  assert.equal(respuestaAjena.codigo, 'RECUPERACION_EXPIRADA');
  assert.equal(jugadores.get('socket-pendiente'), jugador);

  await reloj.ejecutar(1);
  await Promise.resolve();
  assert.equal(jugadores.has('socket-pendiente'), false);
  assert.equal(gestor.obtener(usuarioId), null);
  assert.deepEqual(finalizadas, [92]);
  assert.deepEqual(limpiados, [usuarioId]);
  assert.ok(io.emitidos.some(({ evento, datos }) =>
    evento === EVENTOS.JUGADOR_DESCONECTADO && datos === 'socket-pendiente'
  ));

  const socketTarde = crearSocket('socket-tarde', usuarioId, nombre);
  configurar(io, socketTarde, opciones);
  const respuestaTarde = await registrar(socketTarde, { recuperar: true });
  assert.equal(respuestaTarde.ok, false);
  assert.equal(respuestaTarde.codigo, 'RECUPERACION_EXPIRADA');

  observador.connected = false;
  await observador.recibir('disconnect', 'client namespace disconnect');
});
