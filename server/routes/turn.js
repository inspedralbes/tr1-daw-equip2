const express = require('express');
const router = express.Router();
const crypto = require('crypto');

// Generem les credencials temporals del servidor de TURN
function generarCredencials(nom) {
    const secret = process.env.TURN_SECRET;
    const host = process.env.TURN_HOST;

    if (!secret || !host) {
        throw new Error('Falta la configuració del servidor TURN');
    }

    const caducitat = Math.floor(Date.now() / 1000) + 3600;
    const username = `${caducitat}:${nom}`;
    const credential = crypto.createHmac('sha1', secret)
        .update(username)
        .digest('base64');

    return {
        iceServers: [
            {
                urls: `stun:${host}:3478`
            },
            {
                urls: [
                    `turn:${host}:3478?transport=udp`,
                    `turn:${host}:3478?transport=tcp`,
                    `turns:${host}:5349?transport=tcp`
                ],
                username: username,
                credential: credential
            }
        ]
    };
}
// GET/api/turn-credentials
// Li retornem les credencials temporals del servidor TURN.
router.get('/turn-credentials', (req, res) => {
    if (!req.user || !req.user.nombre) {
        return res.status(401).json({
            error: 'Sessió necessària'
        });
    }
    try {
        const credencials = generarCredencials(req.user.nombre);
        res.status(200).json(credencials);
    } catch {
        res.status(500).json({
            error: 'No es poden generar les credencials TURN'
        });
    }
});
module.exports = router;