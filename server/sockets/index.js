// Importamos la configuración de los eventos de jugadores.
const { configurarJugadores } = require('./jugadores');
const registrarSenyalitzacio = require('../../senyalitzacio-webrtc');

// Función que configura los eventos de Socket.IO.
function configurarSockets(io) {

    // Detectamos cuándo un cliente se conecta al servidor.
    io.on('connection', (socket) => {

        console.log('Jugador conectado:', socket.id);

        // Delegamos la gestión del jugador a su propio módulo.
        configurarJugadores(io, socket);
        registrarSenyalitzacio(io, socket);
    });
}

// Exportamos la función para utilizarla desde server.js.
module.exports = configurarSockets;