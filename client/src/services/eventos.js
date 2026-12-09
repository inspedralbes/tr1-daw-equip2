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
  // Chat (JAN-07 en el cliente, MIG-06 en el servidor). Iguales que en shared/eventos.js
  ENVIAR_MENSAJE: 'enviarMissatge',
  MENSAJE_CHAT: 'missatgeXat',
  // Escurabutxaques (RIC-07 en el cliente, MIG-08 en el servidor). Igual que en shared/eventos.js
  TIRAR_ESCURABUTXAQUES: 'tirarEscurabutxaques',
  // Blackjack (el joc el porta el servidor). Igual que en shared/eventos.js
  REPARTIR_BLACKJACK: 'repartirBlackjack',
  DEMANAR_CARTA_BLACKJACK: 'demanarCartaBlackjack',
  PLANTARSE_BLACKJACK: 'plantarseBlackjack',
  DOBLAR_BLACKJACK: 'doblarBlackjack',
  // Ruleta (JAN-09). ⚠️ Nombres PROPUESTOS a Miguel para MIG-09: confirmar con shared/eventos.js
  APOSTAR_RULETA: 'apostarRuleta',
  ESTAT_RULETA: 'estatRuleta',
})

export default EVENTOS
