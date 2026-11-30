// Configuración de CORS para Express y Socket.IO.
const cors = require('cors');

// Obtenemos el origen permitido desde las variables de entorno.
// Si no existe, utilizamos localhost durante el desarrollo.
const origenPermitido = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

// Configuración compartida de CORS.
const configuracionCors = {
    origin: origenPermitido,
    methods: ['GET', 'POST']
};

// Exportamos la configuración para utilizarla en Express y Socket.IO.
module.exports = {
    corsMiddleware: cors(configuracionCors),
    configuracionCors
};