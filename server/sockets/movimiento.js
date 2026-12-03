// Eventos compartidos entre cliente y servidor.
const EVENTOS = require('../../shared/eventos');

// Obtenemos los jugadores registrados.
const { jugadores } = require('./jugadores');

// Funciones relacionadas con las zonas y posiciones del mapa.
const { obtenerZona, posicionValida } = require('../../shared/zonas');

// Intervalo entre las difusiones de posiciones (100 ms).
const INTERVALO_MOVIMIENTO = 100;

// Velocidad máxima permitida para los jugadores (px/s).
const VELOCIDAD_MAXIMA = 160;

// Margen adicional para compensar pequeñas diferencias de tiempo.
const MARGEN_MOVIMIENTO = 40;

// Posiciones pendientes de enviar a los demás jugadores.
const posicionesPendientes = new Map();

// Último momento en el que se actualizó cada jugador.
const ultimasActualizaciones = new Map();



function validarMovimiento(jugador, datos, ahora) {

  // Comprobamos que el jugador esté registrado y dentro del casino.
  if (!jugador || jugador.estado !== 'casino') {
    return 'El jugador no está dentro del casino.';
  }

  // Comprobamos que las coordenadas sean válidas.
  if (!datos || !posicionValida(datos.x, datos.y)) {
    return 'Posición no válida.';
  }

  // Calculamos el tiempo transcurrido desde el último movimiento.
  const ultimaActualizacion =
    ultimasActualizaciones.get(jugador.id) || ahora;

  const tiempoTranscurrido =
    (ahora - ultimaActualizacion) / 1000;

  // Calculamos la distancia entre la posición anterior y la nueva.
  const distancia = Math.hypot(
    datos.x - jugador.x,
    datos.y - jugador.y
  );

  // Distancia máxima permitida según el tiempo transcurrido.
  const distanciaMaxima =
    VELOCIDAD_MAXIMA * tiempoTranscurrido + MARGEN_MOVIMIENTO;

  if (distancia > distanciaMaxima) {
    return 'Movimiento demasiado rápido.';
  }

  // Si no hay errores, el movimiento es válido.
  return null;
}

function actualizarPosicion(jugador, datos, ahora) {

  // Actualizamos las coordenadas del jugador y el movimiento del jugador.
  jugador.x = datos.x;
  jugador.y = datos.y;

  jugador.direccio = datos.direccio;
  jugador.movent = datos.movent;

  // Averiguamos en qué zona del casino se encuentra.
  const zona = obtenerZona(jugador.x, jugador.y);
  jugador.zona = zona ? zona.nombre : null;

  // Guardamos la última posición para la siguiente difusión.
  posicionesPendientes.set(jugador.id, {
    id: jugador.id,
    x: jugador.x,
    y: jugador.y,
    zona: jugador.zona
  });

  // Registramos el momento de esta actualización.
  ultimasActualizaciones.set(jugador.id, ahora);

  // Guardamos la última posición para la siguiente difusión.
  posicionesPendientes.set(jugador.id, {
      id: jugador.id,
      x: jugador.x,
      y: jugador.y,
      zona: jugador.zona,
      direccio: jugador.direccio,
      movent: jugador.movent
  });
} 

function configurarMovimiento(io) {

  // Escuchamos las nuevas conexiones.
  io.on('connection', (socket) => {

    // Netegem les dades de moviment quan el jugador surt del casino.
    socket.on(EVENTOS.ACTUALIZAR_ESTADO_JUGADOR, (datos) => {
        if (datos && datos.estado === 'lobby') {
            posicionesPendientes.delete(socket.id);
            ultimasActualizaciones.delete(socket.id);
        }
    });

    // Recibimos las coordenadas enviadas por el jugador.
    socket.on(EVENTOS.ACTUALIZAR_POSICION_JUGADOR, (datos, responder) => {

      
      // Comprobamos si el cliente ha enviado una función para recibir la respuesta.
      if (typeof responder !== 'function') {
        responder = () => {};
      }

      const jugador = jugadores.get(socket.id);
      const ahora = Date.now();

      // Comprobamos si el movimiento es válido.
      const error = validarMovimiento(jugador, datos, ahora);
      if (error) {
        return responder({
          ok: false,
          error
        });
      }

      // Actualizamos la posición del jugador.
      actualizarPosicion(jugador, datos, ahora);

      responder({ ok: true });
    });

    // Limpiamos los datos temporales al desconectarse.
    socket.on('disconnect', () => {
      posicionesPendientes.delete(socket.id);
      ultimasActualizaciones.delete(socket.id);
    });

  });
    // Difundimos las posiciones cada 100 milisegundos.
  setInterval(() => {
    difundirPosiciones(io);
  }, INTERVALO_MOVIMIENTO);
}

function difundirPosiciones(io) {

  // Si no hay movimientos pendientes, no enviamos nada.
  if (posicionesPendientes.size === 0) return;

  // Convertimos el Map en un array de posiciones.
  const posiciones = Array.from(posicionesPendientes.values());

  // Enviamos todas las posiciones en un único evento.
  io.emit(EVENTOS.POSICIONES_JUGADORES, posiciones);

  // Vaciamos las posiciones que ya hemos enviado.
  posicionesPendientes.clear();
}

module.exports = { configurarMovimiento };