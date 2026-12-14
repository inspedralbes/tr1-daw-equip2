// Parelles de jugadors que tenen una trucada de proximitat.
const parelles = new Map();

const penjades = new Map();

function jugadorDisponible(jugador) {
  return jugador?.estado === 'casino' && jugador.zona === 'bar' && !jugador.reconectando;
}

function calcularDistancia(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function podenMantenirTrucada(a, b) {
  return jugadorDisponible(a) && jugadorDisponible(b) && calcularDistancia(a, b) < 130;
}

function clau(a, b) {
  return [a, b].sort().join(':');
}

function podenIniciarTrucada(a, b) {
  return a.id !== b.id && !penjades.has(clau(a.id, b.id)) &&
    calcularDistancia(a, b) <= 100;
}

function salaValida(io, jugadores, sala, id) {
  const parella = parelles.get(sala);
  if (!parella) return false;

  const { jugadorA, jugadorB } = parella;
  if (id !== jugadorA && id !== jugadorB) return false;

  return [jugadorA, jugadorB].every(idJugador => {
    const socket = io.sockets.sockets.get(idJugador);
    return socket?.data.salaProximitat === sala && !socket.data.canviantEstat;
  }) && podenMantenirTrucada(jugadores.get(jugadorA), jugadores.get(jugadorB));
}

function penjar(io, jugadores, sala) {
  const parella = parelles.get(sala);
  if (!parella) return;

  // Evitem tornar a trucar a la mateixa persona fins que se separin.
  penjades.set(clau(parella.jugadorA, parella.jugadorB), parella);
  eliminarParella(io, sala);
  actualitzarParelles(io, jugadores);
}

let numeroSala = 0;

// Crear una sala de vídeo per als dos jugadors.
function crearParella(io, jugadorA, jugadorB) {
  const socketA = io.sockets.sockets.get(jugadorA.id);
  const socketB = io.sockets.sockets.get(jugadorB.id);

  if (!socketA || !socketB) return;

  if (socketA.data.canviantEstat ||
      socketB.data.canviantEstat) return;

  numeroSala++;

  const sala = `bar-${numeroSala}`;

  parelles.set(sala, {
    jugadorA: jugadorA.id,
    jugadorB: jugadorB.id
  });

  // Assignar la mateixa sala als dos jugadors.
  socketA.data.salaProximitat = sala;
  socketB.data.salaProximitat = sala;

  // Avisar els clients perquè iniciïn la videotrucada.
  socketA.emit('webrtc:proximitat', { sala });
  socketB.emit('webrtc:proximitat', { sala });
}

// Finalitzar una parella de proximitat.
function eliminarParella(io, sala) {
  const parella = parelles.get(sala);

  if (!parella) return;

  parelles.delete(sala);

  for (const id of [parella.jugadorA, parella.jugadorB]) {
    const socket = io.sockets.sockets.get(id);

    if (!socket) continue;

    socket.data.salaProximitat = null;

    // Tancar la sala anterior al servidor.
    if (socket.data.videoSala === sala) {
      socket.data.sortirSalaVideo?.();
    }

    // Avisar el client perquè tanqui la videotrucada.
    socket.emit('webrtc:proximitat', {
      sala: null
    });
  }
}

// Comprovar les parelles existents i buscar-ne de noves.
function actualitzarParelles(io, jugadores) {
  const ocupats = new Set();

  for (const [id, { jugadorA, jugadorB }] of penjades) {
    if (!io.sockets.sockets.has(jugadorA) || !io.sockets.sockets.has(jugadorB) ||
        !podenMantenirTrucada(jugadores.get(jugadorA), jugadores.get(jugadorB))) {
      penjades.delete(id);
    }
  }

  // Comprovar si les trucades actuals es poden mantenir.
  for (const [sala, parella] of parelles) {
    if (!salaValida(io, jugadores, sala, parella.jugadorA)) {
      eliminarParella(io, sala);
      continue;
    }

    ocupats.add(parella.jugadorA);
    ocupats.add(parella.jugadorB);
  }

  // Buscar jugadors disponibles dins del bar.
  const disponibles = Array.from(jugadores.values())
    .filter(jugador => {
      const socket = io.sockets.sockets.get(jugador.id);

      return jugadorDisponible(jugador) &&
        socket &&
        !socket.data.canviantEstat &&
        !ocupats.has(jugador.id);
    });

  // Buscar el jugador disponible més proper.
  for (const jugador of disponibles) {
    if (ocupats.has(jugador.id)) continue;

    let jugadorProper = null;
    let distanciaMinima = Infinity;

    for (const altre of disponibles) {
      if (ocupats.has(altre.id)) continue;

      if (!podenIniciarTrucada(jugador, altre)) {
        continue;
      }

      const distancia = calcularDistancia(jugador, altre);

      if (distancia < distanciaMinima) {
        distanciaMinima = distancia;
        jugadorProper = altre;
      }
    }

    if (jugadorProper) {
      crearParella(io, jugador, jugadorProper);

      ocupats.add(jugador.id);
      ocupats.add(jugadorProper.id);
    }
  }
}
module.exports = { actualitzarParelles, salaValida, penjar };
