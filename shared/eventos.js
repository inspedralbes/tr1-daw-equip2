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

  // Zonas y ocupación (MIG-05).
  JUGADOR_ENTRA_ZONA: 'jugadorEntraZona',
  JUGADOR_SALE_ZONA: 'jugadorSaleZona',
  OCUPACION_ZONA_ACTUALIZADA: 'ocupacionZonaActualizada',
  JUGADOR_CERCA_BAR: 'jugadorCercaBar',
  JUGADOR_SALE_CERCA_BAR: 'jugadorSaleCercaBar',

  // Chat (MIG-06 al servidor, JAN-07 al cliente).
  ENVIAR_MENSAJE: 'enviarMissatge',
  MENSAJE_CHAT: 'missatgeXat',

  // Tragaperras (MIG-08 al servidor, RIC-07 al cliente).
  TIRAR_ESCURABUTXAQUES: 'tirarEscurabutxaques',
  // Recàrrega diària de fitxes a la caixa (MIG-11).
  RECLAMAR_RECARGA_CAJA: 'reclamarRecargaCaja',
  // Consulta de l'estat de la recàrrega (RIC-10).
  CONSULTAR_RECARGA_CAJA: 'consultarRecargaCaja',
  // Barra del bar: consumicions simbòliques pagades amb fitxes.
  DEMANAR_BEGUDA: 'demanarBeguda',
  BEGUDA_SERVIDA: 'begudaServida',

  // Ruleta compartida por mesas (MIG-09).
  ENTRAR_MESA_RULETA: 'entrarMesaRuleta',
  ESTADO_MESA_RULETA: 'estadoMesaRuleta',
  APOSTAR_RULETA: 'apostarRuleta',
  RESULTADO_RULETA: 'resultadoRuleta',
  // Blackjack (gestionado por el servidor).
  REPARTIR_BLACKJACK: 'repartirBlackjack',
  DEMANAR_CARTA_BLACKJACK: 'demanarCartaBlackjack',
  PLANTARSE_BLACKJACK: 'plantarseBlackjack',
  DOBLAR_BLACKJACK: 'doblarBlackjack',
};

module.exports = EVENTOS;