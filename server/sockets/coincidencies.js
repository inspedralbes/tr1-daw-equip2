const { coincidencies } = require('../../db');

// Coincidències actives entre sockets.
const actives = new Map();

// Processar les operacions en ordre per evitar coincidències duplicades.
let cua = Promise.resolve();

function executar(operacio) {
  cua = cua.then(operacio).catch((error) => {
    console.error('Error en les coincidències:', error);
  });

  return cua;
}

// Registrar una coincidència entre dos jugadors.
function iniciar(socketA, socketB) {
  const sessioA = socketA.data.sessioCasinoId;
  const sessioB = socketB.data.sessioCasinoId;

  const usuariA = socketA.data.usuari?.id;
  const usuariB = socketB.data.usuari?.id;

  if (!sessioA || !sessioB || !usuariA || !usuariB) return;
  if (usuariA === usuariB) return;

  const clau = [socketA.id, socketB.id].sort().join(':');

  if (actives.has(clau)) return;

  const dades = {
    socketA: socketA.id,
    socketB: socketB.id,
    sessioA,
    sessioB,
    usuariA,
    usuariB
  };

  actives.set(clau, dades);

  const inici = new Date();

  executar(() => coincidencies.iniciarCoincidencia(
    sessioA,
    usuariA,
    sessioB,
    usuariB,
    inici
  ));
}

// Finalitzar les coincidències d'un jugador.
function finalitzar(socketId) {
  const fi = new Date();

  for (const [clau, dades] of actives) {
    if (dades.socketA !== socketId &&
        dades.socketB !== socketId) {
      continue;
    }

    actives.delete(clau);

    executar(() => coincidencies.finalitzarCoincidencia(
      dades.sessioA,
      dades.usuariA,
      dades.sessioB,
      dades.usuariB,
      fi
    ));
  }

  return cua;
}

module.exports = {
  iniciar,
  finalitzar
};