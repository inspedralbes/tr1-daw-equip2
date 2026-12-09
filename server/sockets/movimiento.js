const EVENTOS = require('../../shared/eventos');

const {
  jugadores,
  puedeEntrarZona,
  notificarCambioZona
} = require('./jugadores');

const {
  ZONAS,
  obtenerZona,
  posicionValida,
  MESAS_RULETA,
  obtenerMesaRuleta
} = require('../../shared/zonas');
const { entrarEnMesa, salirDeMesa } = require('./ruleta');

const INTERVALO_MOVIMIENTO = 100;
const VELOCIDAD_MAXIMA = 160;
const MARGEN_MOVIMIENTO = 40;

// Distancia máxima para considerar que alguien está cerca del bar.
const DISTANCIA_BAR = 100;

const posicionesPendientes = new Map();
const ultimasActualizaciones = new Map();
const jugadoresCercaBar = new Map();

// Obtenemos las dimensiones del bar desde las zonas del mapa.
const zonaBar = ZONAS.find(zona => zona.nombre === 'bar');

function validarMovimiento(jugador, datos, ahora) {
  if (!jugador || jugador.estado !== 'casino') {
    return 'El jugador no está dentro del casino.';
  }

  if (!datos || !posicionValida(datos.x, datos.y)) {
    return 'Posición no válida.';
  }

  const ultimaActualizacion =
    ultimasActualizaciones.get(jugador.id) || ahora;

  const tiempoTranscurrido =
    (ahora - ultimaActualizacion) / 1000;

  const distancia = Math.hypot(
    datos.x - jugador.x,
    datos.y - jugador.y
  );

  const distanciaMaxima =
    VELOCIDAD_MAXIMA * tiempoTranscurrido + MARGEN_MOVIMIENTO;

  if (distancia > distanciaMaxima) {
    return 'Movimiento demasiado rápido.';
  }

  return null;
}

// Calcula la distancia desde el jugador hasta el rectángulo del bar.
function calcularDistanciaBar(x, y) {
  const puntoX = Math.max(
    zonaBar.x,
    Math.min(x, zonaBar.x + zonaBar.ancho)
  );

  const puntoY = Math.max(
    zonaBar.y,
    Math.min(y, zonaBar.y + zonaBar.alto)
  );

  return Math.hypot(x - puntoX, y - puntoY);
}

// Comprueba si el jugador se acerca o se aleja del bar.
function actualizarProximidadBar(io, jugador) {
  const distancia = calcularDistanciaBar(jugador.x, jugador.y);
  const estaCerca = distancia <= DISTANCIA_BAR;
  const estabaCerca = jugadoresCercaBar.get(jugador.id) || false;

  if (estaCerca && !estabaCerca) {
    jugadoresCercaBar.set(jugador.id, true);

    console.log(`[MIG-05] ${jugador.nombre} está cerca del bar.`);

    io.emit(EVENTOS.JUGADOR_CERCA_BAR, {
      jugador: jugador.id,
      nombre: jugador.nombre,
      distancia
    });
  }

  if (!estaCerca && estabaCerca) {
    jugadoresCercaBar.set(jugador.id, false);

    console.log(`[MIG-05] ${jugador.nombre} se ha alejado del bar.`);

    io.emit(EVENTOS.JUGADOR_SALE_CERCA_BAR, {
      jugador: jugador.id,
      nombre: jugador.nombre,
      distancia
    });
  }
}

// Limpia la proximidad cuando el jugador abandona el casino.

function limpiarProximidadBar(io, jugador) {
  if (jugadoresCercaBar.get(jugador.id)) {

    io.emit(EVENTOS.JUGADOR_SALE_CERCA_BAR, {
      jugador: jugador.id,
      nombre: jugador.nombre,
      distancia: null
    });
  }

  jugadoresCercaBar.delete(jugador.id);
}

<<<<<<< HEAD
// Mantiene al jugador en la sala de la mesa de ruleta que le corresponde.
function actualizarSalaRuleta(socket, jugador) {
  // Averiguamos si el jugador ya estaba dentro de alguna mesa.
  const mesaAnterior = MESAS_RULETA.find(mesa =>
    socket.rooms.has(mesa.id)
  );

  // Calculamos la mesa más cercana usando la posición del servidor.
  const mesaActual = obtenerMesaRuleta(jugador.x, jugador.y);

  // Si estaba en una mesa diferente, abandonamos esa sala.
  if (mesaAnterior && mesaAnterior.id !== mesaActual) {
    socket.leave(mesaAnterior.id);
  }

  // Si ya estaba dentro de una mesa y se acerca a otra,
  // cambiamos automáticamente a la nueva.
  if (mesaAnterior && mesaActual && mesaAnterior.id !== mesaActual) {
    socket.join(mesaActual.id);
  }

  // Si se aleja de la mesa, sale de su sala.
  if (mesaAnterior && !mesaActual) {
    socket.leave(mesaAnterior.id);
=======
// Mantiene al jugador en la sala de la mesa de ruleta que tiene al lado:
// entra al acercarse a una mesa (y recibe el estado de la ronda), cambia si
// pasa a la otra y sale al alejarse. El panel no tiene que pedir nada.
function actualizarSalaRuleta(io, socket, jugador) {
  if (!socket) return;

  const mesaAnterior = MESAS_RULETA.find(mesa =>
    socket.rooms.has(mesa.id)
  )?.id ?? null;

  // La mesa más cercana, con la posición del servidor (null si no hay ninguna al lado).
  const mesaActual = obtenerMesaRuleta(jugador.x, jugador.y);

  if (mesaAnterior === mesaActual) return;

  if (mesaAnterior) salirDeMesa(socket, mesaAnterior);

  if (mesaActual) {
    entrarEnMesa(io, socket, mesaActual).catch(error => {
      console.error('Error entrando en la ruleta:', error);
    });
>>>>>>> origin/dev
  }
}

function actualizarPosicion(jugador, datos, ahora, io) {
  const zonaAnterior = jugador.zona;
  const zonaNueva = obtenerZona(datos.x, datos.y);

  jugador.x = datos.x;
  jugador.y = datos.y;
  jugador.direccio = datos.direccio;
  jugador.movent = datos.movent;
  jugador.zona = zonaNueva ? zonaNueva.nombre : null;

  notificarCambioZona(
    io,
    jugador,
    zonaAnterior,
    jugador.zona
  );

  // Comprobamos la proximidad al bar después de actualizar la posición.
  actualizarProximidadBar(io, jugador);

  // Actualizamos también la sala de ruleta según su nueva posición.
  actualizarSalaRuleta(
<<<<<<< HEAD
=======
    io,
>>>>>>> origin/dev
    io.sockets.sockets.get(jugador.id),
    jugador
  );

  posicionesPendientes.set(jugador.id, {
    id: jugador.id,
    x: jugador.x,
    y: jugador.y,
    zona: jugador.zona,
    direccio: jugador.direccio,
    movent: jugador.movent
  });

  ultimasActualizaciones.set(jugador.id, ahora);
}

function configurarMovimiento(io) {
  if (!zonaBar) {
    throw new Error('No existe la zona bar en el mapa.');
  }

  io.on('connection', (socket) => {
    // Limpiamos los datos al salir al lobby.
    socket.on(EVENTOS.ACTUALIZAR_ESTADO_JUGADOR, (datos) => {
      if (datos && datos.estado === 'lobby') {
        const jugador = jugadores.get(socket.id);

      if (jugador) {
        limpiarProximidadBar(io, jugador);
      }

      // Abandonamos cualquier mesa de ruleta al volver al lobby.
      for (const mesa of MESAS_RULETA) {
        socket.leave(mesa.id);
      }

        // Abandonamos cualquier mesa de ruleta al volver al lobby.
        for (const mesa of MESAS_RULETA) {
          socket.leave(mesa.id);
        }

        posicionesPendientes.delete(socket.id);
        ultimasActualizaciones.delete(socket.id);
      }
    });

    // Recibimos las coordenadas enviadas por el jugador.
    socket.on(EVENTOS.ACTUALIZAR_POSICION_JUGADOR, (datos, responder) => {
      if (typeof responder !== 'function') {
        responder = () => {};
      }

      const jugador = jugadores.get(socket.id);
      const ahora = Date.now();

      const error = validarMovimiento(jugador, datos, ahora);

      if (error) {
        return responder({
          ok: false,
          error
        });
      }

      const zonaDestino = obtenerZona(datos.x, datos.y);

      if (
        zonaDestino &&
        zonaDestino.nombre !== jugador.zona &&
        !puedeEntrarZona(zonaDestino.nombre, jugador.id)
      ) {
        return responder({
          ok: false,
          error: `La zona ${zonaDestino.nomSala} está llena.`
        });
      }

      actualizarPosicion(jugador, datos, ahora, io);

      responder({ ok: true });
    });

    // Limpiamos los datos temporales al desconectarse.
    socket.on('disconnect', () => {
      const jugador = jugadores.get(socket.id);

      if (jugador) {
        limpiarProximidadBar(io, jugador);
      }

      posicionesPendientes.delete(socket.id);
      ultimasActualizaciones.delete(socket.id);
      jugadoresCercaBar.delete(socket.id);
    });
  });

  setInterval(() => {
    difundirPosiciones(io);
  }, INTERVALO_MOVIMIENTO);
}

function difundirPosiciones(io) {
  if (posicionesPendientes.size === 0) return;

  const posiciones = Array.from(posicionesPendientes.values());

  io.emit(EVENTOS.POSICIONES_JUGADORES, posiciones);

  posicionesPendientes.clear();
}

module.exports = { configurarMovimiento };
