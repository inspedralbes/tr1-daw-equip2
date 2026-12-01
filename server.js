// Importar dependencias para crear y configurar el servidor
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const registrarSenyalitzacio = require('./senyalitzacio-webrtc');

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

    //Senyalitzacio de WebRTC (JOR-01): reenvia oferta, resposta i ICE dins de cada sala de video
    registrarSenyalitzacio(io, socket);
    // [CAMBIO Jose] Se añade el segundo parámetro «respuesta»: es el acknowledgement de Socket.IO.
    // El cliente hace socket.emit('registrarJugador', datos, (r) => ...) y recibe
    // { ok: true } o { ok: false, error: '...' }. Antes, si el nombre no era válido, el servidor
    // hacía return sin decir nada y el cliente creía que había entrado (JAN-02 pide mostrar el error).
    socket.on(EVENTOS.REGISTRAR_JUGADOR, (datos, respuesta) => {

        // [CAMBIO Jose] Si el cliente no pasa función de respuesta, no falla: simplemente no se responde.
        const responder = typeof respuesta === 'function' ? respuesta : () => { };

        // [CAMBIO Jose] En cada error, además del console.log de Miguel, se responde al cliente
        // con un mensaje que la vista de Entrada puede mostrar tal cual (en catalán, como la interfaz).

        //Denegamos que el cliente pueda ejecutar repetidas veces este evento
        if (jugadores.has(socket.id)) {
            console.log('Este jugador ya está registrado');
            return responder({ ok: false, error: 'Ja estàs registrat.' });
        }

        // Comprobamos que el nombre recibido sea válido
        if (!datos || typeof datos.nombre !== 'string') {
            console.log('Datos de registro no válidos');
            return responder({ ok: false, error: 'Dades de registre no vàlides.' });
        }

        const nombre = datos.nombre.trim();

        // [CAMBIO Jose] Mínimo 2 caracteres en vez de 1, como pide JAN-02 (el cliente valida lo mismo).
        // Comprobamos que el nombre tenga entre 2 y 20 caracteres
        if (nombre.length < 2 || nombre.length > 20) {
            console.log('Nombre no válido');
            return responder({ ok: false, error: 'El nom ha de tenir entre 2 i 20 caràcters.' });
        }

        // [CAMBIO Jose] Nuevo: no se permiten nombres repetidos (sin distinguir mayúsculas).
        // JAN-02 pone el nombre repetido como ejemplo de rechazo del servidor.
        const nombreEnUso = Array.from(jugadores.values()).some(
            (j) => j.nombre.toLowerCase() === nombre.toLowerCase()
        );
        if (nombreEnUso) {
            console.log('Nombre repetido:', nombre);
            return responder({ ok: false, error: 'Aquest nom ja està en ús. Tria\'n un altre.' });
        }

        // [CAMBIO Jose] Nuevo: avatar y color. Antes se descartaban y los demás no podían pintar
        // al jugador (lobby de JAN-03 y avatares de Phaser).
        // - avatar: identificador del personaje, p. ej. 'avatar-1' (letras minúsculas, números y guiones).
        //   La lista concreta de avatares se acordará con quien hace Phaser.
        // - color: hexadecimal de 6 dígitos, p. ej. '#d4a017'.
        const avatar = datos.avatar;
        const color = datos.color;
        if (typeof avatar !== 'string' || !/^[a-z0-9-]{1,30}$/.test(avatar)) {
            console.log('Avatar no válido:', avatar);
            return responder({ ok: false, error: 'Tria un avatar.' });
        }
        if (typeof color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(color)) {
            console.log('Color no válido:', color);
            return responder({ ok: false, error: 'Tria un color.' });
        }

        // Creamos el objeto del jugador
        // [CAMBIO Jose] Se añaden avatar y color al objeto (antes solo id y nombre).
        const jugador = {
            id: socket.id,
            nombre: nombre,
            avatar: avatar,
            color: color
        };

        // Guardamos el jugador en el Map
        jugadores.set(socket.id, jugador);

        // Enviamos al jugador la lista de todos los jugadores registrados
        socket.emit(EVENTOS.LISTA_JUGADORES, Array.from(jugadores.values()));

        // Avisamos a los demás jugadores de que alguien acaba de entrar
        for (const [id] of jugadores) {
            if (id !== socket.id) {
                io.to(id).emit(EVENTOS.JUGADOR_CONECTADO, jugador);
            }
        }
        console.log('Jugador registrado:', jugador);

        // [CAMBIO Jose] Se confirma el registro al cliente para que pueda ir al lobby.
        responder({ ok: true });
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
