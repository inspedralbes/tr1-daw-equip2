// Nombres de los eventos de Socket.IO entre el cliente y el servidor.
//
// Copia de shared/eventos.js (lo mantiene Miguel, MIG-02). Si cambia allí,
// hay que cambiarlo también aquí: los valores tienen que ser exactamente iguales.
// No se importa directamente porque el contenedor del cliente solo ve la carpeta client/
// y porque shared/eventos.js usa CommonJS (module.exports), que Vite no carga en el código.
const EVENTOS = Object.freeze({
  REGISTRAR_JUGADOR: 'registrarJugador',
  JUGADOR_CONECTADO: 'jugadorConectado',
  LISTA_JUGADORES: 'listaJugadores',
  JUGADOR_DESCONECTADO: 'jugadorDesconectado',
})

export default EVENTOS
