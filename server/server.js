// Dependencias necesarias para crear el servidor.
const express = require('express');
const http = require('http');
const path = require('node:path');
const { Server } = require('socket.io');

// Importamos nuestros módulos.
const { corsMiddleware, configuracionCors } = require('./config/cors');
const {
    aplicarCapcaleresSeguretat,
    aplicarCapcaleresSocketIO
} = require('./config/securityHeaders');
const healthRouter = require('./routes/health');

// Registre, inici de sessió i usuari actual (MIG-07).
const authRouter = require('./routes/auth');

// Estadístiques i rànquing (JOR-08).
const estadistiquesRouter = require('./routes/estadistiques');

// Fotos de perfil (JOR-06).
const perfilRouter = require('./routes/perfil');

// Credencials temporals del servidor TURN (RIC-13).
const turnRouter = require('./routes/turn');

const configurarSockets = require('./sockets');

// Creamos la aplicación de Express.
const app = express();
app.disable('x-powered-by');

// Cabeceras básicas para HTTP y para el transporte de Socket.IO.
app.use(aplicarCapcaleresSeguretat);

// Aplicamos la configuración CORS a Express.
app.use(corsMiddleware);

// Llegeix el cos JSON de les peticions (com a molt 10 KB: només hi ha formularis petits).
app.use(express.json({ limit: '10kb' }));

// Conectamos las rutas HTTP.
app.use('/api', healthRouter);
app.use('/api', authRouter);
app.use('/api', perfilRouter);
app.use('/api', turnRouter);
app.use('/api', estadistiquesRouter);

// Servir les fotos de perfil dels usuaris (JOR-06).
app.use('/uploads', express.static(
  path.join(__dirname, '../uploads'),
  {
    maxAge: 0,
    index: false,
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }
  }
));

// Si una ruta falla (p. ex. la BD no respon), el client rep JSON amb { error, codigo }, no una pàgina HTML.
// Express 5 hi envia també els errors de les funcions async.
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
    if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
        return res.status(400).json({ error: 'Petició no vàlida.', codigo: 'DADES_INVALIDES' });
    }

    console.error('Error a', req.method, req.originalUrl, error);
    res.status(500).json({ error: 'Error del servidor. Torna-ho a provar.', codigo: 'ERROR' });
});

// Creamos el servidor HTTP utilizando Express.
const server = http.createServer(app);

// Creamos Socket.IO asociado al mismo servidor HTTP.
const io = new Server(server, {
    cors: configuracionCors
});
io.engine.on('headers', aplicarCapcaleresSocketIO);

// Obtenemos el puerto desde las variables de entorno.
const PORT = process.env.PORT || 3000;

// Configuramos los eventos de Socket.IO.
configurarSockets(io);

// Ponemos el servidor a escuchar conexiones.
server.listen(PORT, () => {
    console.log(`Servidor funcionando en el puerto ${PORT}`);
});