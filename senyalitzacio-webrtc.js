// Senyalització de WebRTC per Socket.IO (JOR-01).
//
// El servidor NO toca el vídeo: només reenvia l'oferta, la resposta i els
// candidats ICE entre dos navegadors. El vídeo viatja directe entre ells.
// Regla: només es reenvia entre usuaris de la mateixa sala de vídeo.
//
// Esdeveniments (documentats a doc/protocol-webrtc.md):
//   client -> servidor   webrtc:join, webrtc:leave, webrtc:offer, webrtc:answer, webrtc:ice
//   servidor -> client   webrtc:peers, webrtc:peer-left, webrtc:offer, webrtc:answer, webrtc:ice, webrtc:error
const proximitat = require('./server/sockets/proximitat');
const coincidencies = require('./server/sockets/coincidencies');
const EVENTOS = require('./shared/eventos');
const { jugadores } = require('./server/sockets/jugadores');
// TODO (MIG-02): quan existeixi shared/eventos.js, moure aquests noms allà.
const EVENTS = {
  JOIN: 'webrtc:join',
  LEAVE: 'webrtc:leave',
  PEERS: 'webrtc:peers',
  PEER_LEFT: 'webrtc:peer-left',
  OFFER: 'webrtc:offer',
  ANSWER: 'webrtc:answer',
  ICE: 'webrtc:ice',
  ERROR: 'webrtc:error',
};

// Una taula té com a màxim 6 persones (la trucada és en malla).
const MAX_PER_SALA = 6;
const MAX_LONGITUD_SDP = 128 * 1024;
const MAX_LONGITUD_CANDIDAT = 4096;

const nomDeSala = (sala) => `video:${sala}`;

function esObjecte(valor) {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function validarUnio(payload, nomAutenticat) {
  if (!esObjecte(payload)) return null;

  const sala = typeof payload.sala === 'string' ? payload.sala.trim() : '';
  const nom = typeof payload.nom === 'string' ? payload.nom.trim() : '';

  if (
    !sala ||
    sala.length > 50 ||
    /[\u0000-\u001f\u007f]/.test(sala) ||
    !nom ||
    nom.length > 20 ||
    nom !== nomAutenticat
  ) {
    return null;
  }

  return { sala, nom: nomAutenticat };
}

function validarSenyal(payload, tipus) {
  if (!esObjecte(payload) ||
      typeof payload.to !== 'string' ||
      payload.to.length === 0 ||
      payload.to.length > 128) {
    return false;
  }

  if (tipus === 'offer' || tipus === 'answer') {
    return esObjecte(payload.sdp) &&
      payload.sdp.type === tipus &&
      typeof payload.sdp.sdp === 'string' &&
      payload.sdp.sdp.trim().length > 0 &&
      Buffer.byteLength(payload.sdp.sdp, 'utf8') <= MAX_LONGITUD_SDP;
  }

  if (tipus !== 'ice' || !esObjecte(payload.candidate)) return false;

  const candidate = payload.candidate;
  return typeof candidate.candidate === 'string' &&
    Buffer.byteLength(candidate.candidate, 'utf8') <= MAX_LONGITUD_CANDIDAT &&
    (candidate.sdpMid == null ||
      (typeof candidate.sdpMid === 'string' && candidate.sdpMid.length <= 256)) &&
    (candidate.sdpMLineIndex == null ||
      (Number.isInteger(candidate.sdpMLineIndex) &&
        candidate.sdpMLineIndex >= 0 &&
        candidate.sdpMLineIndex <= 1024)) &&
    (candidate.usernameFragment == null ||
      (typeof candidate.usernameFragment === 'string' &&
        candidate.usernameFragment.length <= 256));
}

function registrarSenyalitzacio(io, socket) {
  // Treu el socket de la seva sala de vídeo i avisa la resta.
  function sortirDeLaSala() {
    const sala = socket.data.videoSala;
    if (!sala) return;

    socket.leave(nomDeSala(sala));
    socket.data.videoSala = null;

    socket.to(nomDeSala(sala)).emit(
      EVENTS.PEER_LEFT,
      { id: socket.id }
    );

    // Finalitzar les coincidències de la videotrucada (JOR-08).
    coincidencies.finalitzar(socket.id);

    // Netejar l'estat de la videotrucada (JOR-04).
    const jugador = jugadores.get(socket.id);

    if (jugador) {
      jugador.enLlamada = false;
      jugador.microActivo = false;
      jugador.camaraActiva = false;

      io.emit(EVENTOS.JUGADOR_ACTUALIZADO, jugador);
    }
  }
  socket.data.sortirSalaVideo = sortirDeLaSala;

  // Reenvia un senyal a un altre usuari només si tots dos són a la mateixa sala.
  function reenviar(esdeveniment, payload, dadesExtra, tipus) {
    const sala = socket.data.videoSala;
    if (!sala) return;
    if (!validarSenyal(payload, tipus)) {
      socket.emit(EVENTS.ERROR, { codi: 'DADES_INVALIDES' });
      return;
    }

    const to = payload.to;
    if (sala.startsWith('bar-') &&
        (to === socket.id || !proximitat.salaValida(io, jugadores, sala, socket.id))) return;

    const membres = io.sockets.adapter.rooms.get(nomDeSala(sala));
    if (!membres || !membres.has(to)) return;

    io.to(to).emit(esdeveniment, { from: socket.id, ...dadesExtra });
  }

  socket.on(EVENTS.JOIN, (payload) => {
    const unio = validarUnio(payload, socket.data.usuari?.nom);
    if (!unio) {
      socket.emit(EVENTS.ERROR, { codi: 'DADES_INVALIDES' });
      return;
    }
    const { sala, nom } = unio;
    const esBar = sala.startsWith('bar-');
    if (sala === 'bar' || (esBar && !proximitat.salaValida(io, jugadores, sala, socket.id)) ||
        (!esBar && jugadores.get(socket.id)?.zona === 'bar')) {
      socket.emit(EVENTS.ERROR, { codi: 'ZONA_INVALIDA', sala });
      return;
    }
    if (socket.data.videoSala === sala) return;

    // Comprovem que el jugador estigui a la zona de la taula.
    if (sala === 'roulette' || sala === 'blackjack') {
      const jugador = jugadores.get(socket.id);

      if (!jugador || jugador.estado !== 'casino' || jugador.zona !== sala) {
        socket.emit(EVENTS.ERROR, { codi: 'ZONA_INVALIDA' });
        return;
      }
    }
    // No iniciar trucades mentre el jugador surt del casino.
    if (socket.data.canviantEstat) return;

    // Si ja era en una altra sala, en surt primer.
    if (socket.data.videoSala) sortirDeLaSala();

    const membres = io.sockets.adapter.rooms.get(nomDeSala(sala));
    if (membres && membres.size >= (esBar ? 2 : MAX_PER_SALA)) {
      socket.emit(EVENTS.ERROR, { codi: 'SALA_PLENA', sala });
      return;
    }

    // Llista dels qui ja hi són (abans d'entrar nosaltres): el nouvingut els truca.
    const presents = [...(membres ?? [])].map((id) => ({
      id,
      nom: io.sockets.sockets.get(id)?.data.nom ?? '',
    }));

    socket.data.nom = nom;
    socket.data.videoSala = sala;
    socket.join(nomDeSala(sala));
    socket.emit(EVENTS.PEERS, { sala, peers: presents });
    // Registrar amb qui coincideix el jugador (JOR-08).
    if (esBar || sala === 'roulette' || sala === 'blackjack') {
      for (const participant of presents) {
        const altreSocket = io.sockets.sockets.get(participant.id);
        if (altreSocket) coincidencies.iniciar(socket, altreSocket);
      }
    }
  });

  socket.on(EVENTS.LEAVE, (dades) => {
    // Una sortida endarrerida no ha de tancar una parella nova.
    const sala = dades?.sala ?? socket.data.videoSala ?? socket.data.salaProximitat;
    if (sala && sala === socket.data.salaProximitat) {
      proximitat.penjar(io, jugadores, sala);
    } else if (sala === socket.data.videoSala) {
      sortirDeLaSala();
    }
  });
  socket.on('disconnect', () => proximitat.actualitzarParelles(io, jugadores));
  // 'disconnecting' (no 'disconnect'): el socket encara pot emetre a la sala.
  socket.on('disconnecting', sortirDeLaSala);

  socket.on(EVENTS.OFFER, (p) => reenviar(
    EVENTS.OFFER,
    p,
    { nom: socket.data.nom, sdp: p?.sdp },
    'offer'
  ));
  socket.on(EVENTS.ANSWER, (p) => reenviar(
    EVENTS.ANSWER,
    p,
    { sdp: p?.sdp },
    'answer'
  ));
  socket.on(EVENTS.ICE, (p) => reenviar(
    EVENTS.ICE,
    p,
    { candidate: p?.candidate },
    'ice'
  ));
}

module.exports = registrarSenyalitzacio;
module.exports.validarSenyal = validarSenyal;
module.exports.validarUnio = validarUnio;
