// Importar dependencias para crear y configurar el servidor
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

//Importo nombre de los eventos desde shared/eventos.js
const EVENTOS = require('./shared/eventos')

// Mapa donde almacenaremos los jugadores registrados.
// La clave será el socket.id y el valor serán sus datos.
const jugadores = new Map();

//Creo la aplicacion de Express y el servidor HTTP
//Socket usara este mismmo servidor para gestionar 
//las conexiones en teimpo real
const app = express();
const server = http.createServer(app);

//Configuro CORS para que el frontend se pueda
//comunicar con el backend asi vue y node se pueden
//ejecutar en puertos diferentes
app.use(cors());

//Creo el servidor de Socket asociado al server http
//Durante el desarrollo aceptamos cualquier origen
// (Deberiamos limitarlo en produccion)
const io = new Server(server, {
cors: {
origin: '*',
methods: ['GET', 'POST']
}
});

//El puerto sale de la variable de entorno PORT (3000 si no existe).
//Ojo: tiene que ser || y no |, que es un OR de bits (4000|3000 da 4024)
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
console.log(`Servidor funcionando en el puerto ${PORT}`);
});

//Gestion de conexiones de jugadores
//Socket.IO ejecuta la funcion por navegador conectado al server
io.on('connection', (socket) => {
    console.log('Jugador conectado: ', socket.id)

    socket.on(EVENTOS.REGISTRAR_JUGADOR, (datos, responder) => {

    // Función para responder al cliente mediante acknowledgement.
    const responderRegistro = typeof responder === 'function'
        ? responder
        : () => {};

    // Evitamos que un jugador se registre dos veces.
    if (jugadores.has(socket.id)) {
        return responderRegistro({
            ok: false,
            error: 'Ja estàs registrat.'
        });
    }

    // Comprobamos que los datos recibidos sean correctos.
    if (!datos || typeof datos !== 'object') {
        return responderRegistro({
            ok: false,
            error: 'Dades de registre no vàlides.'
        });
    }

    // Validamos el nombre.
    if (typeof datos.nombre !== 'string') {
        return responderRegistro({
            ok: false,
            error: 'Dades de registre no vàlides.'
        });
    }

    const nombre = datos.nombre.trim();

    if (nombre.length < 2 || nombre.length > 20) {
        return responderRegistro({
            ok: false,
            error: 'El nom ha de tenir entre 2 i 20 caràcters.'
        });
    }

    // Comprobamos que el nombre no esté ocupado.
    const nombreOcupado = Array.from(jugadores.values()).some(
        jugador => jugador.nombre.toLowerCase() === nombre.toLowerCase()
    );

    if (nombreOcupado) {
        return responderRegistro({
            ok: false,
            error: "Aquest nom ja està en ús. Tria'n un altre."
        });
    }

    // Validamos el avatar.
    if (
        typeof datos.avatar !== 'string' ||
        !/^[a-z0-9-]{1,30}$/.test(datos.avatar)
    ) {
        return responderRegistro({
            ok: false,
            error: 'Tria un avatar.'
        });
    }

    // Validamos el color hexadecimal.
    if (
        typeof datos.color !== 'string' ||
        !/^#[0-9a-fA-F]{6}$/.test(datos.color)
    ) {
        return responderRegistro({
            ok: false,
            error: 'Tria un color.'
        });
    }

    // Creamos el jugador con todos sus datos.
    const jugador = {
        id: socket.id,
        nombre: nombre,
        avatar: datos.avatar,
        color: datos.color
    };

    // Guardamos el jugador en el Map.
    jugadores.set(socket.id, jugador);

    // Enviamos la lista completa al jugador que acaba de entrar.
    socket.emit(EVENTOS.LISTA_JUGADORES, Array.from(jugadores.values()));

    // Avisamos al resto de jugadores.
    for (const [id] of jugadores) {
        if (id !== socket.id) {
            io.to(id).emit(EVENTOS.JUGADOR_CONECTADO, jugador);
        }
    }

    console.log('Jugador registrado:', jugador);

    // Confirmamos al cliente que el registro ha sido correcto.
    responderRegistro({ ok: true });
});

    //Detectamos cunado un jugador pierde la conexion
    socket.on('disconnect', () => {

        // Comprobamos si el jugador estaba registrado
        const jugador = jugadores.get(socket.id);

        if (!jugador) {
            return;
        }

        // Eliminamos al jugador del Map
        jugadores.delete(socket.id);

        console.log('Jugador desconectado:', jugador);

        // Avisamos a los demás jugadores de que ha salido
        for (const [id] of jugadores) {
            io.to(id).emit(EVENTOS.JUGADOR_DESCONECTADO, socket.id);
        }
    });
})
