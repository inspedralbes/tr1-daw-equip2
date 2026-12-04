const EVENTOS = require('../../shared/eventos');
const { SPAWN, obtenerZona } = require('../../shared/zonas');

const jugadores = new Map();

function configurarJugadores(io, socket) {
  socket.on(EVENTOS.REGISTRAR_JUGADOR, (datos, responder) => {
    const responderRegistro =
      typeof responder === 'function' ? responder : () => {};

    if (jugadores.has(socket.id)) {
      return responderRegistro({ ok: false, error: 'Ja estàs registrat.' });
    }

    if (!datos || typeof datos !== 'object' ||
        typeof datos.nombre !== 'string') {
      return responderRegistro({
        ok: false,
        error: 'Dades de registre no vàlides.'
      });
    }

    const nombre = datos.nombre.trim();

    if (nombre.length < 2 || nombre.length > 20) {
      return responderRegistro({
        ok: false,
        error: 'El nom ha de tenir entre 2 i 20 caràcters.'
      });
    }

    const nombreOcupado = Array.from(jugadores.values()).some(
      jugador => jugador.nombre.toLowerCase() === nombre.toLowerCase()
    );

    if (nombreOcupado) {
      return responderRegistro({
        ok: false,
        error: 'Aquest nom ja està en ús. Tria un altre.'
      });
    }

    if (typeof datos.avatar !== 'string' ||
        !/^[a-z0-9-]{1,30}$/.test(datos.avatar)) {
      return responderRegistro({ ok: false, error: 'Tria un avatar.' });
    }

    if (typeof datos.color !== 'string' ||
        !/^#[0-9a-fA-F]{6}$/.test(datos.color)) {
      return responderRegistro({ ok: false, error: 'Tria un color.' });
    }

    const jugador = {
      id: socket.id,
      nombre,
      avatar: datos.avatar,
      color: datos.color,
      estado: 'lobby',
      x: null,
      y: null,
      zona: null,

      // Estat de la videotrucada (JOR-04).
      enLlamada: false,
      microActivo: false,
      camaraActiva: false
    };

    jugadores.set(socket.id, jugador);

    socket.emit(
      EVENTOS.LISTA_JUGADORES,
      Array.from(jugadores.values())
    );

    for (const [id] of jugadores) {
      if (id !== socket.id) {
        io.to(id).emit(EVENTOS.JUGADOR_CONECTADO, jugador);
      }
    }

    console.log('Jugador registrado:', jugador);
    responderRegistro({ ok: true });
  });

  // Cambia al jugador entre el lobby y el casino.
  socket.on(EVENTOS.ACTUALIZAR_ESTADO_JUGADOR, (datos, responder) => {
    const responderEstado =
      typeof responder === 'function' ? responder : () => {};

    const jugador = jugadores.get(socket.id);

    if (!jugador) {
      return responderEstado({
        ok: false,
        error: 'El jugador no está registrado.'
      });
    }

    if (!datos || !['lobby', 'casino'].includes(datos.estado)) {
      return responderEstado({
        ok: false,
        error: 'Estado no vàlid.'
      });
    }

    if (datos.estado === 'casino') {
      const zonaSpawn = obtenerZona(SPAWN.x, SPAWN.y);

      const jugadoresEnZona = Array.from(jugadores.values()).filter(
        otro => otro.id !== socket.id && otro.zona === zonaSpawn.nombre
      ).length;

      if (jugadoresEnZona >= zonaSpawn.capacidad) {
        return responderEstado({
          ok: false,
          error: 'La recepció està plena.'
        });
      }

      jugador.estado = 'casino';
      jugador.x = SPAWN.x;
      jugador.y = SPAWN.y;
      jugador.zona = zonaSpawn.nombre;
      jugador.direccio = 'avall';
      jugador.movent = false;
    } else {
      jugador.estado = 'lobby';
      jugador.x = null;
      jugador.y = null;
      jugador.zona = null;

      // Netejar l'estat de la trucada en sortir del casino.
      jugador.enLlamada = false;
      jugador.microActivo = false;
      jugador.camaraActiva = false;
    }

    io.emit(EVENTOS.JUGADOR_ACTUALIZADO, jugador);

    console.log('Estado actualizado:', jugador);
    responderEstado({ ok: true, jugador });
  });

  // Actualitzar l'estat de la videotrucada (JOR-04).
  socket.on(EVENTOS.ACTUALIZAR_ESTADO_LLAMADA, (datos) => {
    const jugador = jugadores.get(socket.id);

    if (!jugador || !datos) return;

    // Comprovar que les dades siguin booleanes.
    if (
      typeof datos.enLlamada !== 'boolean' ||
      typeof datos.microActivo !== 'boolean' ||
      typeof datos.camaraActiva !== 'boolean'
    ) {
      return;
    }

    // El jugador ha d'estar al casino i en una sala de vídeo.
    jugador.enLlamada =
      jugador.estado === 'casino' &&
      !!socket.data.videoSala &&
      datos.enLlamada;

    jugador.microActivo = jugador.enLlamada && datos.microActivo;
    jugador.camaraActiva = jugador.enLlamada && datos.camaraActiva;

    // Informar la resta de jugadors.
    io.emit(EVENTOS.JUGADOR_ACTUALIZADO, jugador);
  });

  socket.on('disconnect', () => {
    const jugador = jugadores.get(socket.id);

    if (!jugador) return;

    jugadores.delete(socket.id);
    console.log('Jugador desconectado:', jugador);

    for (const [id] of jugadores) {
      io.to(id).emit(EVENTOS.JUGADOR_DESCONECTADO, socket.id);
    }
  });
}

module.exports = { configurarJugadores, jugadores };
