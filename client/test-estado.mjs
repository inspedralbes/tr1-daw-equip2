/* global process */
import { io } from 'socket.io-client';
import { URL_SERVIDOR, crearCompte } from './test-comptes.mjs';

// Des de MIG-07, per connectar-se cal haver iniciat sessió: es crea un compte de prova.
const { token } = await crearCompte('PruebaEstado');
const socket = io(URL_SERVIDOR, { auth: { token } });

socket.on('connect', () => {
    console.log('Conectado:', socket.id);

    socket.emit('registrarJugador', {
        nombre: 'PruebaEstado',
        avatar: 'avatar-1',
        color: '#d4a017'
    }, (registro) => {
        console.log('Registro:', registro);

        if (!registro.ok) return socket.disconnect();

        socket.emit('actualizarEstadoJugador', {
            estado: 'casino'
        }, (entrada) => {
            console.log('Entrada al casino:', entrada);

            if (
                !entrada.ok ||
                entrada.jugador.estado !== 'casino' ||
                entrada.jugador.x !== 640 ||
                entrada.jugador.y !== 864 ||
                entrada.jugador.zona !== 'reception'
            ) {
                console.error('ERROR: datos de entrada incorrectos.');
                socket.disconnect();
                return;
            }

            console.log('Correcto: posición y zona asignadas.');

            socket.emit('actualizarEstadoJugador', {
                estado: 'lobby'
            }, (salida) => {
                console.log('Salida al lobby:', salida);

                if (
                    salida.ok &&
                    salida.jugador.estado === 'lobby' &&
                    salida.jugador.x === null &&
                    salida.jugador.zona === null
                ) {
                    console.log('Correcto: estado y posición restablecidos.');
                } else {
                    console.error('ERROR: salida incorrecta.');
                }

                socket.disconnect();
            });
        });
    });
});

socket.on('connect_error', (error) => {
    console.error('Error de conexión:', error.message);
    process.exitCode = 1;
});
