// Xat general i de taula (MIG-06). La part del client és PanelChat.vue (JAN-07).
//
//   client → servidor:  enviarMissatge { canal: 'general' | 'mesa', text }
//                       resposta: { ok: true } o { ok: false, error }
//   servidor → clients: missatgeXat { id, canal, zona, autor: { id, nombre, color }, text, hora }
//
// 'general' arriba a tots els que són al casino, i 'mesa', només als de la mateixa zona.
// La zona la posa el servidor (la del jugador que escriu): el client no l'envia.
const crypto = require('crypto');
const EVENTOS = require('../../shared/eventos');
const { jugadores } = require('./jugadores');

const LONGITUD_MAXIMA = 200;

// Com a molt 5 missatges cada 5 segons per jugador.
const MAXIM_MISSATGES = 5;
const FINESTRA_MS = 5000;

// Hora dels últims missatges de cada compte, també després de reconnectar.
const enviamentsRecents = new Map();

function limpiarLimitesChat(usuarioId) {
  enviamentsRecents.delete(usuarioId);
}

function configurarChat(io, socket) {
  socket.on(EVENTOS.ENVIAR_MENSAJE, (datos, responder) => {
    const responderMensaje =
      typeof responder === 'function' ? responder : () => {};

    // Només pot escriure qui és dins del casino.
    const jugador = jugadores.get(socket.id);

    if (!jugador || jugador.estado !== 'casino') {
      return responderMensaje({ ok: false, error: 'Has d\'estar dins del casino.' });
    }

    if (!datos || typeof datos !== 'object' || typeof datos.text !== 'string') {
      return responderMensaje({ ok: false, error: 'Missatge no vàlid.' });
    }

    if (datos.canal !== 'general' && datos.canal !== 'mesa') {
      return responderMensaje({ ok: false, error: 'Canal no vàlid.' });
    }

    if (datos.canal === 'mesa' && !jugador.zona) {
      return responderMensaje({ ok: false, error: 'No ets a cap taula.' });
    }

    // Els caràcters de control (salts de línia, tabuladors...) es tornen espais.
    // L'HTML no s'escapa aquí: el client el pinta amb {{ }}, que ja l'escapa.
    // Si s'escapés als dos llocs, un «<» es veuria com «&lt;».
    const text = datos.text.replace(/\p{Cc}/gu, ' ').trim();

    if (text.length === 0) {
      return responderMensaje({ ok: false, error: 'El missatge és buit.' });
    }

    if (text.length > LONGITUD_MAXIMA) {
      return responderMensaje({ ok: false, error: `Màxim ${LONGITUD_MAXIMA} caràcters.` });
    }

    // Límit de missatges: es compten els dels últims 5 segons.
    const ara = Date.now();
    const usuarioId = socket.data.usuari.id;
    const recents = (enviamentsRecents.get(usuarioId) || []).filter(
      hora => ara - hora < FINESTRA_MS
    );

    if (recents.length >= MAXIM_MISSATGES) {
      enviamentsRecents.set(usuarioId, recents);
      return responderMensaje({
        ok: false,
        error: 'Massa missatges seguits. Espera uns segons.'
      });
    }

    recents.push(ara);
    enviamentsRecents.set(usuarioId, recents);

    const mensaje = {
      id: crypto.randomUUID(),
      canal: datos.canal,
      zona: datos.canal === 'mesa' ? jugador.zona : null,
      autor: { id: jugador.id, nombre: jugador.nombre, color: jugador.color },
      text,
      hora: ara
    };

    // També li arriba a qui l'ha escrit, i així el veu com els altres.
    for (const [id, otro] of jugadores) {
      if (otro.estado !== 'casino') continue;
      if (mensaje.canal === 'mesa' && otro.zona !== jugador.zona) continue;

      io.to(id).emit(EVENTOS.MENSAJE_CHAT, mensaje);
    }

    responderMensaje({ ok: true });
  });

}

module.exports = { configurarChat, limpiarLimitesChat };
