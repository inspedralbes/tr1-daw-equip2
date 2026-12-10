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
const { errors, escurabutxaques } = require('../../db');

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

function limpiarCooldownEscurabutxaques(usuarioId) {
  ultimaTirada.delete(usuarioId);
}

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
  socket.on(EVENTOS.TIRAR_ESCURABUTXAQUES, async (datos, responder) => {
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
    const usuariId = socket.data.usuari.id;

    const tiradaAnterior = ultimaTirada.get(usuariId);
    if (ara - (tiradaAnterior?.hora ?? 0) < DURADA_TIRADA_MS) {
      return responderTirada({ ok: false, error: 'La màquina encara gira.' });
    }

    // Es marca abans d'anar a la BD: així dues peticions alhora no poden fer dues tirades.
    const marcaTirada = { hora: ara };
    ultimaTirada.set(usuariId, marcaTirada);

    try {
    // Generar el resultat de la tirada.
    const rodets = generarRodets();
    const premi = calcularPremi(rodets, datos.aposta);

    // Desar la partida, l'aposta i actualitzar el saldo.
    const saldoNou = await escurabutxaques.registrarTirada(
    usuariId,
    datos.aposta,
    rodets,
    premi
    );

      responderTirada({ ok: true, rodets, premi, saldo: saldoNou });
    } catch (error) {
      // Si no s'ha pogut tirar, es pot tornar a provar de seguida (p. ex. amb una aposta més petita).
      if (ultimaTirada.get(usuariId) === marcaTirada) {
        ultimaTirada.delete(usuariId);
      }

      if (error instanceof errors.SaldoInsuficient) {
        return responderTirada({ ok: false, error: 'No tens prou fitxes.' });
      }

      console.error('Error a la tirada de l\'escurabutxaques:', error);
      responderTirada({ ok: false, error: 'No s\'ha pogut fer la tirada. Torna-ho a provar.' });
    }
  });

}

module.exports = {
  configurarEscurabutxaques,
  SIMBOLS,
  PREMIS_TRIO,
  generarRodets,
  calcularPremi,
  apostaValida,
  limpiarCooldownEscurabutxaques
};
