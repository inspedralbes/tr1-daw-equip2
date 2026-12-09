// Només es pot connectar al Socket.IO qui ha iniciat sessió (MIG-07).
//
// El client envia el token al handshake: io(url, { auth: { token } }) (client/src/services/socket.js).
// Si no hi és o no és vàlid, la connexió es rebutja amb l'error 'TOKEN_INVALID' (al client, connect_error).
// Si és vàlid, el compte queda a socket.data.usuari = { id, nom } per als altres mòduls.
const { verificarToken } = require('../config/auth');

function configurarAutenticacio(io) {
  io.use((socket, next) => {
    const usuari = verificarToken(socket.handshake.auth && socket.handshake.auth.token);

    if (!usuari) {
      return next(new Error('TOKEN_INVALID'));
    }

    socket.data.usuari = usuari;
    next();
  });
}

module.exports = { configurarAutenticacio };
