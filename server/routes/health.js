// Router de Express para comprobar el estado del servidor.
const express = require('express');

const router = express.Router();

// GET /api/health
// Devuelve información básica sobre el estado del backend.
router.get('/health', (req, res) => {
    res.status(200).json({
        ok: true,
        mensaje: 'Servidor funcionando correctamente'
    });
});

module.exports = router;