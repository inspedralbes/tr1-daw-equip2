const EVENTOS = Object.freeze({
  REGISTRAR_JUGADOR: 'registrarJugador',
  JUGADOR_CONECTADO: 'jugadorConectado',
  LISTA_JUGADORES: 'listaJugadores',
  JUGADOR_DESCONECTADO: 'jugadorDesconectado',
  ACTUALIZAR_ESTADO_JUGADOR: 'actualizarEstadoJugador',
  JUGADOR_ACTUALIZADO: 'jugadorActualizado',
  ACTUALIZAR_POSICION_JUGADOR: 'actualizarPosicionJugador',
  POSICIONES_JUGADORES: 'posicionesJugadores',
  ACTUALIZAR_ESTADO_LLAMADA: 'actualizarEstadoLlamada',
  // Chat (JAN-07). ⚠️ Nombres PROPUESTOS a Miguel para MIG-06: confirmar con shared/eventos.js
  ENVIAR_MENSAJE: 'enviarMissatge',
  MENSAJE_CHAT: 'missatgeXat',
})

export default EVENTOS
