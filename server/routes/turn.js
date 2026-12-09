const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { requereixSessio } = require('../config/auth');

// Generem les credencials temporals del servidor de TURN
function generarCredencials(nom) {
    const secret = process.env.TURN_SECRET;
    const host = process.env.TURN_HOST || 'g2.daw.inspedralbes.cat';

    // En local, si no tenim el secret TURN, retornem només STUN.
    if (!secret) {
        return {
            iceServers: [
                {
                    urls: `stun:${host}:3478`
                }
            ]
        };
    }

    const caducitat = Math.floor(Date.now() / 1000) + 86400;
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
router.get('/turn-credentials', requereixSessio,(req, res) => {
    try {
        const credencials = generarCredencials(req.usuari.nom);
        res.status(200).json(credencials);
    } catch {
        res.status(500).json({
            error: 'No es poden generar les credencials TURN'
        });
    }
});
module.exports = router;