const { actualitzarParelles } = require('./proximitat');
const { usuaris,sessions } = require('../../db');
const EVENTOS = require('../../shared/eventos');
const { SPAWN, SPAWN_PASILLO, ZONAS, obtenerZona } = require('../../shared/zonas');
const coincidencies = require('./coincidencies');
const { crearGestorReconexion } = require('./reconexion');
const jugadores = new Map();
const jugadoresPorUsuario = new Map();
const reconexiones = crearGestorReconexion();

// Devuelve los jugadores que están dentro de una zona.
function obtenerJugadoresZona(nombreZona) {
  return Array.from(jugadores.values())
    .filter(jugador =>
      jugador.estado === 'casino' &&
      jugador.zona === nombreZona
    )
    .map(jugador => ({
      id: jugador.id,
      nombre: jugador.nombre,
      avatar: jugador.avatar,
      color: jugador.color
    }));
}

// Comprueba si una zona tiene espacio para otro jugador.
function puedeEntrarZona(nombreZona, idJugador) {
  const zona = ZONAS.find(z => z.nombre === nombreZona);

  if (!zona) return true;

  const ocupantes = Array.from(jugadores.values()).filter(
    jugador =>
      jugador.estado === 'casino' &&
      jugador.zona === nombreZona &&
      jugador.id !== idJugador
  ).length;

  return ocupantes < zona.capacidad;
}

// Elige dónde aparece el jugador al entrar al casino: en la recepción si hay
// sitio y, si está llena, en el pasillo de al lado (así nadie se queda fuera
// aunque el casino tenga sitio). Devuelve { x, y, zona } o null si no puede entrar.
function elegirPuntoEntrada(idJugador) {
  const zonaSpawn = obtenerZona(SPAWN.x, SPAWN.y);

  if (zonaSpawn && puedeEntrarZona(zonaSpawn.nombre, idJugador)) {
    return { x: SPAWN.x, y: SPAWN.y, zona: zonaSpawn.nombre };
  }

  if (!SPAWN_PASILLO) return null;

  // El pasillo no es ninguna zona, pero si un día se mueve el punto dentro
  // de una, también respetamos su aforo.
  const zonaPasillo = obtenerZona(SPAWN_PASILLO.x, SPAWN_PASILLO.y);

  if (zonaPasillo && !puedeEntrarZona(zonaPasillo.nombre, idJugador)) {
    return null;
  }

  return {
    x: SPAWN_PASILLO.x,
    y: SPAWN_PASILLO.y,
    zona: zonaPasillo ? zonaPasillo.nombre : null
  };
}

// Informa de la entrada o salida y actualiza la ocupación.
function notificarCambioZona(io, jugador, zonaAnterior, zonaNueva) {
  if (zonaAnterior === zonaNueva) return;

  if (zonaAnterior) {
    io.emit(EVENTOS.JUGADOR_SALE_ZONA, {
      jugador: jugador.id,
      nombre: jugador.nombre,
      zona: zonaAnterior
    });

    const ocupantes = obtenerJugadoresZona(zonaAnterior);
    const zona = ZONAS.find(z => z.nombre === zonaAnterior);

    io.emit(EVENTOS.OCUPACION_ZONA_ACTUALIZADA, {
      zona: zonaAnterior,
      jugadores: ocupantes,
      ocupacion: ocupantes.length,
      capacidad: zona ? zona.capacidad : 0
    });
  }

  if (zonaNueva) {
    io.emit(EVENTOS.JUGADOR_ENTRA_ZONA, {
      jugador: {
        id: jugador.id,
        nombre: jugador.nombre,
        avatar: jugador.avatar,
        color: jugador.color
      },
      zona: zonaNueva
    });

    const ocupantes = obtenerJugadoresZona(zonaNueva);
    const zona = ZONAS.find(z => z.nombre === zonaNueva);

    io.emit(EVENTOS.OCUPACION_ZONA_ACTUALIZADA, {
      zona: zonaNueva,
      jugadores: ocupantes,
      ocupacion: ocupantes.length,
      capacidad: zona ? zona.capacidad : 0
    });
  }
}

function configurarJugadores(io, socket, opciones = {}) {
  const gestorReconexion = opciones.gestorReconexion ?? reconexiones;
  const buscarUsuario = opciones.buscarUsuario ?? usuaris.cercarPerId;
  const finalizarSesion = opciones.finalizarSesion ?? sessions.finalitzarSessio;
  const obtenerManoBlackjack = opciones.obtenerManoBlackjack ?? (() => null);
  const alExpirar = opciones.alExpirar ?? (() => {});

  async function eliminarJugador(usuarioId, registro) {
    const { jugador, sessioCasinoId } = registro;
    if (jugadores.get(jugador.id) !== jugador) return;

    const zonaAnterior = jugador.zona;
    jugadores.delete(jugador.id);
    if (jugadoresPorUsuario.get(usuarioId) === jugador.id) {
      jugadoresPorUsuario.delete(usuarioId);
    }

    notificarCambioZona(io, jugador, zonaAnterior, null);

    for (const [id] of jugadores) {
      io.to(id).emit(EVENTOS.JUGADOR_DESCONECTADO, jugador.id);
    }

    alExpirar(usuarioId);

    if (sessioCasinoId) {
      try {
        await finalizarSesion(sessioCasinoId);
      } catch (error) {
        console.error('Error en tancar la sessió:', error);
      }
    }
  }

  socket.on(EVENTOS.REGISTRAR_JUGADOR, async (datos, responder) => {
    const responderRegistro =
      typeof responder === 'function' ? responder : () => {};

    if (jugadores.has(socket.id)) {
      const jugadorRegistrado = jugadores.get(socket.id);
      if (jugadoresPorUsuario.get(socket.data.usuari.id) === socket.id) {
        return responderRegistro({
          ok: true,
          recuperado: true,
          jugador: jugadorRegistrado,
          jugadores: Array.from(jugadores.values()),
          manoBlackjack: obtenerManoBlackjack(socket.data.usuari.id)
        });
      }

      return responderRegistro({
        ok: false,
        error: 'Ja estàs registrat.'
      });
    }

    if (!datos || typeof datos !== 'object') {
      return responderRegistro({
        ok: false,
        error: 'Dades de registre no vàlides.'
      });
    }

    if (datos.recuperar !== undefined && typeof datos.recuperar !== 'boolean') {
      return responderRegistro({
        ok: false,
        error: 'Dades de registre no vàlides.'
      });
    }

    const usuarioId = socket.data.usuari.id;
    const pendiente = gestorReconexion.obtener(usuarioId);

    if (datos.recuperar && !pendiente) {
      return responderRegistro({
        ok: false,
        codigo: 'RECUPERACION_EXPIRADA',
        error: 'El període de reconexió ha expirat. Torna a entrar.'
      });
    }

    if (pendiente) {
      if (jugadoresPorUsuario.get(usuarioId) !== pendiente.jugador.id) {
        return responderRegistro({
          ok: false,
          error: 'Ja ets dins del casino en una altra pestanya.'
        });
      }

      const registro = gestorReconexion.recuperar(usuarioId);
      if (!registro) {
        return responderRegistro({
          ok: false,
          codigo: 'RECUPERACION_EXPIRADA',
          error: 'El període de reconexió ha expirat. Torna a entrar.'
        });
      }

      const jugador = registro.jugador;
      const idAnterior = jugador.id;

      jugadores.delete(idAnterior);
      jugador.id = socket.id;
      jugador.reconectando = false;
      jugadores.set(socket.id, jugador);
      jugadoresPorUsuario.set(usuarioId, socket.id);
      socket.data.sessioCasinoId = registro.sessioCasinoId ?? null;

      for (const [id] of jugadores) {
        if (id === socket.id) continue;

        io.to(id).emit(EVENTOS.JUGADOR_DESCONECTADO, idAnterior);
        io.to(id).emit(EVENTOS.JUGADOR_CONECTADO, jugador);
      }

      if (jugador.zona === 'bar') actualitzarParelles(io, jugadores);
      return responderRegistro({
        ok: true,
        recuperado: true,
        jugador,
        jugadores: Array.from(jugadores.values()),
        manoBlackjack: obtenerManoBlackjack(usuarioId)
      });
    }

    if (jugadoresPorUsuario.has(usuarioId)) {
      return responderRegistro({
        ok: false,
        error: 'Ja ets dins del casino en una altra pestanya.'
      });
    }

    // El nom és el del compte amb què s'ha iniciat sessió (MIG-07): no es fa cas del que
    // envia el client, perquè ningú es pugui fer passar per un altre.
    const nombre = socket.data.usuari.nom;

    if (nombre.length < 2 || nombre.length > 20) {
      return responderRegistro({
        ok: false,
        error: 'El nom ha de tenir entre 2 i 20 caràcters.'
      });
    }

    const nombreOcupado = Array.from(jugadores.values()).some(
      jugador => jugador.nombre.toLowerCase() === nombre.toLowerCase()
    );

    // Els noms dels comptes són únics: si ja hi és, és el mateix compte en una altra pestanya.
    if (nombreOcupado) {
      return responderRegistro({
        ok: false,
        error: 'Ja ets dins del casino en una altra pestanya.'
      });
    }

    if (typeof datos.avatar !== 'string' ||
        !/^[a-z0-9-]{1,30}$/.test(datos.avatar)) {
      return responderRegistro({
        ok: false,
        error: 'Tria un avatar.'
      });
    }

    if (typeof datos.color !== 'string' ||
        !/^#[0-9a-fA-F]{6}$/.test(datos.color)) {
      return responderRegistro({
        ok: false,
        error: 'Tria un color.'
      });
    }

    // Recuperar la foto de perfil del compte autenticat.
    let usuari;

    try {
     usuari = await buscarUsuario(usuarioId);
    } catch {
     return responderRegistro({
        ok: false,
       error: 'No s\'ha pogut recuperar el perfil.'
     });
    }

    if (!usuari) {
     return responderRegistro({
        ok: false,
        error: 'El compte no existeix.'
      });
    }

    // Comprovar que no s'ha desconnectat durant la consulta.
    if (!socket.connected) return;

    if (jugadores.has(socket.id) ||
        jugadoresPorUsuario.has(usuarioId) ||
        Array.from(jugadores.values()).some(
          j => j.nombre.toLowerCase() === nombre.toLowerCase()
        )) {
     return responderRegistro({
        ok: false,
        error: 'Ja ets dins del casino.'
     });
    }

    const jugador = {
      id: socket.id,
      nombre,
      avatar: datos.avatar,
      color: datos.color,
      foto: usuari.foto ?? null,
      estado: 'lobby',
      x: null,
      y: null,
      zona: null,

      // Estat de la videotrucada (JOR-04).
      enLlamada: false,
      microActivo: false,
      camaraActiva: false,
      reconectando: false
    };

    jugadores.set(socket.id, jugador);
    jugadoresPorUsuario.set(usuarioId, socket.id);
    socket.data.sessioCasinoId = null;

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
  // Cambia al jugador entre el lobby y el casino.
  socket.on(EVENTOS.ACTUALIZAR_ESTADO_JUGADOR, async (datos, responder) => {
    const responderEstado =
      typeof responder === 'function' ? responder : () => {};

    const jugador = jugadores.get(socket.id);

    if (!jugador) {
    return responderEstado({
      ok: false,
      error: 'El jugador no està registrat.'
    });
    }

    if (!datos || !['lobby', 'casino'].includes(datos.estado)) {
      return responderEstado({
        ok: false,
        error: 'Estat no vàlid.'
      });
    }

    // Evitar canvis simultanis i sessions duplicades.
    if (socket.data.canviantEstat) {
      return responderEstado({
        ok: false,
        error: 'S\'està processant el canvi d\'estat.'
      });
    }

    if (jugador.estado === datos.estado) {
      return responderEstado({ ok: true, jugador });
    }

    socket.data.canviantEstat = true;

    const zonaAnterior = jugador.zona;

    try {
      if (datos.estado === 'casino') {
        const entrada = elegirPuntoEntrada(socket.id);

      if (!entrada) {
        return responderEstado({
          ok: false,
          error: 'La recepció està plena.'
        });
      }

      // Registrar l'entrada a la base de dades (JOR-08).
      const sessioId = await sessions.iniciarSessio(
        socket.data.usuari.id
      );

      // Si s'ha desconnectat durant la consulta, tanquem la sessió.
      if (!socket.connected) {
        await sessions.finalitzarSessio(sessioId);
        return;
      }

      // Comprovar l'aforament després de la consulta.
      const entradaActual = elegirPuntoEntrada(socket.id);

      if (!entradaActual) {
        await sessions.finalitzarSessio(sessioId);

        return responderEstado({
          ok: false,
          error: 'La recepció està plena.'
        });
      }

      socket.data.sessioCasinoId = sessioId;

      jugador.estado = 'casino';
      jugador.x = entradaActual.x;
      jugador.y = entradaActual.y;
      jugador.zona = entradaActual.zona;
      jugador.direccio = 'avall';
      jugador.movent = false;

    } else {
      if (zonaAnterior === 'bar') actualitzarParelles(io, jugadores);
      // Tancar les coincidències abans de finalitzar la visita.
      await coincidencies.finalitzar(socket.id);
      // Registrar la sortida del casino (JOR-08).
      if (socket.data.sessioCasinoId) {
        await sessions.finalitzarSessio(
          socket.data.sessioCasinoId
        );

        socket.data.sessioCasinoId = null;
      }

      if (!socket.connected) return;

      jugador.estado = 'lobby';
      jugador.x = null;
      jugador.y = null;
      jugador.zona = null;

      // Netejar l'estat de la videotrucada.
      jugador.enLlamada = false;
      jugador.microActivo = false;
      jugador.camaraActiva = false;
    }

    notificarCambioZona(
      io,
      jugador,
      zonaAnterior,
      jugador.zona
    );

    io.emit(EVENTOS.JUGADOR_ACTUALIZADO, jugador);

    responderEstado({ ok: true, jugador });

    }  catch (error) {
      console.error('Error en la sessió del casino:', error);

      responderEstado({
        ok: false,
        error: 'No s\'ha pogut actualitzar la sessió.'
      });
    } finally {
      socket.data.canviantEstat = false;
      if (jugador.zona === 'bar') actualitzarParelles(io, jugadores);
   }
  });

  // Actualizar el estado de la videollamada (JOR-04).
  socket.on(EVENTOS.ACTUALIZAR_ESTADO_LLAMADA, (datos) => {
    const jugador = jugadores.get(socket.id);

    if (!jugador || !datos) return;

    if (
      typeof datos.enLlamada !== 'boolean' ||
      typeof datos.microActivo !== 'boolean' ||
      typeof datos.camaraActiva !== 'boolean'
    ) {
      return;
    }

    jugador.enLlamada =
      jugador.estado === 'casino' &&
      !!socket.data.videoSala &&
      datos.enLlamada;

    jugador.microActivo = jugador.enLlamada && datos.microActivo;
    jugador.camaraActiva = jugador.enLlamada && datos.camaraActiva;

    io.emit(EVENTOS.JUGADOR_ACTUALIZADO, jugador);
  });

  socket.on('disconnect', (motivo) => {
  const jugador = jugadores.get(socket.id);

  if (!jugador) return;

    const usuarioId = socket.data.usuari.id;
    const registro = {
      jugador,
      sessioCasinoId: socket.data.sessioCasinoId
    };
    socket.data.sessioCasinoId = null;

    if (['transport close', 'transport error', 'ping timeout'].includes(motivo)) {
      jugador.reconectando = true;
      jugador.movent = false;
      io.emit(EVENTOS.JUGADOR_ACTUALIZADO, jugador);
      gestorReconexion.desconectar(
        usuarioId,
        registro,
        (id, estado) => eliminarJugador(id, estado)
      );
      return;
    }

    eliminarJugador(usuarioId, registro);
  });
}

module.exports = {
  configurarJugadores,
  jugadores,
  puedeEntrarZona,
  notificarCambioZona,
  obtenerJugadoresZona
};