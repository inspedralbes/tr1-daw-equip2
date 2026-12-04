// Nombres de los eventos compartidos entre cliente y servidor.
const EVENTOS = {
  REGISTRAR_JUGADOR: 'registrarJugador',
  JUGADOR_CONECTADO: 'jugadorConectado',
  LISTA_JUGADORES: 'listaJugadores',
  JUGADOR_DESCONECTADO: 'jugadorDesconectado',
  ACTUALIZAR_ESTADO_JUGADOR: 'actualizarEstadoJugador',
  JUGADOR_ACTUALIZADO: 'jugadorActualizado',
  ACTUALIZAR_POSICION_JUGADOR: 'actualizarPosicionJugador',
  POSICIONES_JUGADORES: 'posicionesJugadores',
  ACTUALIZAR_ESTADO_LLAMADA: 'actualizarEstadoLlamada',
};

module.exports = EVENTOS;
