// Escurabutxaques (MIG-08): el resultat el decideix el servidor, no el navegador,
// perquè ningú pugui fer trampes canviant el codi del client.
// La part del client (la finestra, els rodets i l'animació) és RIC-07, d'en Ricardo.
//
//   client → servidor: tirarEscurabutxaques { maquina: 'slot_01', aposta: 10 }
//   resposta: { ok: true, rodets: ['🍒', '🍒', '🍋'], premi: 10, saldo: 1000 }
//             o { ok: false, error }
const crypto = require('crypto');
const EVENTOS = require('../../shared/eventos');
const { jugadores } = require('./jugadores');
const { obtenirSaldo, desarSaldo, oblidarSaldo } = require('./saldo');

// Els mateixos símbols que pinta el client (PhaserCanvas.vue).
const SIMBOLS = ['🍒', '🍋', '🔔', '⭐', '🍇', '7️⃣'];

// Tres símbols iguals: l'aposta es multiplica per aquest número.
// Dos d'iguals: es recupera l'aposta. Cap: es perd.
// Amb aquesta taula, de mitjana la màquina torna el 92 % del que s'hi aposta (la banca guanya una mica).
const PREMIS_TRIO = {
  '7️⃣': 50,
  '⭐': 20,
  '🔔': 15,
  '🍇': 10,
  '🍋': 8,
  '🍒': 5
};

const APOSTA_MINIMA = 1;
const APOSTA_MAXIMA = 100;

// Les 10 màquines del mapa (capa «interactives»): totes són a la zona «slots».
const MAQUINA_VALIDA = /^slot_(0[1-9]|10)$/;

// Una tirada nova no pot començar fins que el client ha acabat l'animació dels rodets (2 s).
const DURADA_TIRADA_MS = 2000;
const ultimaTirada = new Map();

// Tres símbols a l'atzar. crypto.randomInt és un generador segur i sense biaix.
function generarRodets() {
  return [0, 1, 2].map(() => SIMBOLS[crypto.randomInt(SIMBOLS.length)]);
}

function calcularPremi(rodets, aposta) {
  const [a, b, c] = rodets;

  if (a === b && b === c) return aposta * PREMIS_TRIO[a];
  if (a === b || b === c || a === c) return aposta;
  return 0;
}

function apostaValida(aposta) {
  return Number.isInteger(aposta) && aposta >= APOSTA_MINIMA && aposta <= APOSTA_MAXIMA;
}

function configurarEscurabutxaques(io, socket) {
  socket.on(EVENTOS.TIRAR_ESCURABUTXAQUES, (datos, responder) => {
    const responderTirada =
      typeof responder === 'function' ? responder : () => {};

    const jugador = jugadores.get(socket.id);

    if (!jugador || jugador.estado !== 'casino') {
      return responderTirada({ ok: false, error: 'Has d\'estar dins del casino.' });
    }

    if (!datos || typeof datos !== 'object' ||
        typeof datos.maquina !== 'string' || !MAQUINA_VALIDA.test(datos.maquina)) {
      return responderTirada({ ok: false, error: 'Màquina no vàlida.' });
    }

    // El servidor no es fia del client: el jugador ha de ser de veritat a la zona de les màquines.
    if (jugador.zona !== 'slots') {
      return responderTirada({ ok: false, error: 'Has de ser a prop d\'una màquina.' });
    }

    if (!apostaValida(datos.aposta)) {
      return responderTirada({
        ok: false,
        error: `L'aposta ha de ser un nombre enter entre ${APOSTA_MINIMA} i ${APOSTA_MAXIMA}.`
      });
    }

    const ara = Date.now();

    if (ara - (ultimaTirada.get(socket.id) || 0) < DURADA_TIRADA_MS) {
      return responderTirada({ ok: false, error: 'La màquina encara gira.' });
    }

    const saldo = obtenirSaldo(socket.id);

    if (datos.aposta > saldo) {
      return responderTirada({ ok: false, error: 'No tens prou fitxes.' });
    }

    // La tirada: es resta l'aposta, es genera el resultat i se suma el premi.
    ultimaTirada.set(socket.id, ara);

    const rodets = generarRodets();
    const premi = calcularPremi(rodets, datos.aposta);
    const saldoNou = saldo - datos.aposta + premi;

    desarSaldo(socket.id, saldoNou);
    // Amb MIG-07: desar també la partida i l'aposta a la BD (taules partides i apostes).

    responderTirada({ ok: true, rodets, premi, saldo: saldoNou });
  });

  socket.on('disconnect', () => {
    ultimaTirada.delete(socket.id);
    oblidarSaldo(socket.id);
  });
}

module.exports = {
  configurarEscurabutxaques,
  SIMBOLS,
  PREMIS_TRIO,
  generarRodets,
  calcularPremi,
  apostaValida
};
