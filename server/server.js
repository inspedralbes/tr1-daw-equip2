// Dependencias necesarias para crear el servidor.
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

// Importamos nuestros módulos.
const { corsMiddleware, configuracionCors } = require('./config/cors');
const healthRouter = require('./routes/health');
const configurarSockets = require('./sockets');

// Creamos la aplicación de Express.
const app = express();

// Aplicamos la configuración CORS a Express.
app.use(corsMiddleware);

// Conectamos las rutas HTTP.
app.use('/api', healthRouter);

// Creamos el servidor HTTP utilizando Express.
const server = http.createServer(app);

// Creamos Socket.IO asociado al mismo servidor HTTP.
const io = new Server(server, {
    cors: configuracionCors
});

// Obtenemos el puerto desde las variables de entorno.
const PORT = process.env.PORT || 3000;

// Configuramos los eventos de Socket.IO.
configurarSockets(io);

// Ponemos el servidor a escuchar conexiones.
server.listen(PORT, () => {
    console.log(`Servidor funcionando en el puerto ${PORT}`);
});
