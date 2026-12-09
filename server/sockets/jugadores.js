const { usuaris } = require('../../db');
const EVENTOS = require('../../shared/eventos');
const { SPAWN, SPAWN_PASILLO, ZONAS, obtenerZona } = require('../../shared/zonas');

const jugadores = new Map();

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

function configurarJugadores(io, socket) {
  socket.on(EVENTOS.REGISTRAR_JUGADOR, async (datos, responder) => {
    const responderRegistro =
      typeof responder === 'function' ? responder : () => {};

    if (jugadores.has(socket.id)) {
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
     usuari = await usuaris.cercarPerId(socket.data.usuari.id);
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
        Array.from(jugadores.values()).some(j => j.nombre === nombre)) {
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

    const zonaAnterior = jugador.zona;

    if (datos.estado === 'casino') {
      const entrada = elegirPuntoEntrada(socket.id);

      if (!entrada) {
        return responderEstado({
          ok: false,
          error: 'La recepció està plena.'
        });
      }

      jugador.estado = 'casino';
      jugador.x = entrada.x;
      jugador.y = entrada.y;
      jugador.zona = entrada.zona;
      jugador.direccio = 'avall';
      jugador.movent = false;
    } else {
      jugador.estado = 'lobby';
      jugador.x = null;
      jugador.y = null;
      jugador.zona = null;

      // Limpiamos el estado de la videollamada.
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

    console.log('Estado actualizado:', jugador);
    responderEstado({ ok: true, jugador });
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

  socket.on('disconnect', () => {
    const jugador = jugadores.get(socket.id);

    if (!jugador) return;

    const zonaAnterior = jugador.zona;

    jugadores.delete(socket.id);

    notificarCambioZona(io, jugador, zonaAnterior, null);

    console.log('Jugador desconectado:', jugador);

    for (const [id] of jugadores) {
      io.to(id).emit(EVENTOS.JUGADOR_DESCONECTADO, socket.id);
    }
  });
}

module.exports = {
  configurarJugadores,
  jugadores,
  puedeEntrarZona,
  notificarCambioZona,
  obtenerJugadoresZona
};