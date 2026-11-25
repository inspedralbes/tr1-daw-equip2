// Importar dependencias para crear y configurar el servidor
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { Socket } = require('dgram');

//Importo nombre de los eventos desde shared/eventos.js
const EVENTOS = require('./shared')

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

    socket.on(EVENTOS.REGISTRAR_JUGADOR, (datos) => {

        //Denegamos que el cliente pueda ejecutar repetidas veces este evento
        if (jugadores.has(socket.id)) {
            console.log('Este jugador ya está registrado');
            return;
        }

        // Comprobamos que el nombre recibido sea válido
        if (!datos || typeof datos.nombre !== 'string') {
            console.log('Datos de registro no válidos');
            return;
        }

        const nombre = datos.nombre.trim();

        // Comprobamos que el nombre no esté vacío y tenga como máximo 20 caracteres
        if (nombre.length === 0 || nombre.length > 20) {
            console.log('Nombre no válido');
            return;
        }

        // Creamos el objeto del jugador
        const jugador = {
            id: socket.id,
            nombre: nombre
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
