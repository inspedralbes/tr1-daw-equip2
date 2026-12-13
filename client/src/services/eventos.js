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
  // Recàrrega diària de fitxes a la caixa (MIG-11).
  RECLAMAR_RECARGA_CAJA: 'reclamarRecargaCaja',
  // Consulta de l'estat de la recàrrega (RIC-10).
  CONSULTAR_RECARGA_CAJA: 'consultarRecargaCaja',
  // Barra del bar: consumicions simbòliques pagades amb fitxes. Igual que a shared/eventos.js
  DEMANAR_BEGUDA: 'demanarBeguda',
  BEGUDA_SERVIDA: 'begudaServida',
  // Ruleta compartida (MIG-09).
  ENTRAR_MESA_RULETA: 'entrarMesaRuleta',
  ESTADO_MESA_RULETA: 'estadoMesaRuleta',
  APOSTAR_RULETA: 'apostarRuleta',
  RESULTADO_RULETA: 'resultadoRuleta',
  // Blackjack (gestionado por el servidor).
  REPARTIR_BLACKJACK: 'repartirBlackjack',
  DEMANAR_CARTA_BLACKJACK: 'demanarCartaBlackjack',
  PLANTARSE_BLACKJACK: 'plantarseBlackjack',
  DOBLAR_BLACKJACK: 'doblarBlackjack',
})

export default EVENTOS
