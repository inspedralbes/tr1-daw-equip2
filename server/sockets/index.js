// Importamos la configuración de los eventos de jugadores.
const { configurarJugadores } = require('./jugadores');
const registrarSenyalitzacio = require('../../senyalitzacio-webrtc');

// Importamos la configuración del movimiento de jugadores.
const { configurarMovimiento } = require('./movimiento');
// Xat general i de taula (MIG-06).
const { configurarChat, limpiarLimitesChat } = require('./chat');
// Escurabutxaques: el resultat el decideix el servidor (MIG-08).
const {
    configurarEscurabutxaques,
    limpiarCooldownEscurabutxaques
} = require('./escurabutxaques');
// Només es connecta qui ha iniciat sessió (MIG-07).
const { configurarAutenticacio } = require('./autenticacio');
// Ruleta: rondes compartides per taula (MIG-09).
const { configurarRuleta } = require('./ruleta');
const { configurarCaja } = require('./caja');
const { configurarBar } = require('./bar');
// Blackjack: cartes, crupier i fitxes al servidor.
const {
    configurarBlackjack,
    obtenerManoBlackjack,
    eliminarManoBlackjack
} = require('./blackjack');

function limpiarEstadoTemporal(usuarioId) {
    eliminarManoBlackjack(usuarioId);
    limpiarCooldownEscurabutxaques(usuarioId);
    limpiarLimitesChat(usuarioId);
}

// Función que configura los eventos de Socket.IO.
function configurarSockets(io) {

    // Primer de tot: cap socket es connecta sense un token vàlid.
    configurarAutenticacio(io);

    // Configuramos los eventos relacionados con el movimiento.
    configurarMovimiento(io);

    // Detectamos cuándo un cliente se conecta al servidor.
    io.on('connection', (socket) => {

        console.log('Jugador conectado:', socket.id);

        // Delegamos la gestión del jugador a su propio módulo.
        configurarJugadores(io, socket, {
            obtenerManoBlackjack,
            alExpirar: limpiarEstadoTemporal
        });
        registrarSenyalitzacio(io, socket);
        configurarChat(io, socket);
        configurarEscurabutxaques(io, socket);
        configurarRuleta(io, socket);
        configurarBlackjack(io, socket);
        configurarCaja(socket);
        configurarBar(io, socket);
    });
}

// Exportamos la función para utilizarla desde server.js.
module.exports = configurarSockets;