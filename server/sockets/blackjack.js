// Blackjack: el joc el porta el servidor (les cartes, el crupier i les fitxes), igual que
// l'escurabutxaques (MIG-08), perquè ningú pugui fer trampes canviant el codi del navegador.
// Cada jugador juga la seva mà contra el crupier, a una de les dues taules de la zona «blackjack».
//
//   client → servidor (totes amb resposta):
//     repartirBlackjack      { taula: 'blackjack_01', aposta: 10 }   comença una mà
//     demanarCartaBlackjack  {}                                      «carta»
//     plantarseBlackjack     {}                                      «em planto»
//     doblarBlackjack        {}                                      dobla l'aposta, una carta i es planta
//   resposta: { ok: true, ma: { ... }, saldo } o { ok: false, error }  (vegeu vistaMa)
const crypto = require('crypto');
const EVENTOS = require('../../shared/eventos');
const { jugadores } = require('./jugadores');
const { ajustarSaldo, obtenirSaldo } = require('./saldo');
const { errors } = require('../../db');

const PALS = ['♠', '♥', '♦', '♣'];
const VALORS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const APOSTA_MINIMA = 1;
const APOSTA_MAXIMA = 100;

// Les dues taules del mapa (capa «interactives»): són a la zona «blackjack».
const TAULA_VALIDA = /^blackjack_0[12]$/;

// La mà que juga cada socket ara mateix. Només una alhora.
const mans = new Map();

// ── Regles (funcions pures: es poden provar sense servidor) ──

// Les 52 cartes, barrejades amb Fisher-Yates i crypto.randomInt (segur i sense biaix).
function crearBaralla() {
  const baralla = [];
  for (const pal of PALS) {
    for (const valor of VALORS) baralla.push({ valor, pal });
  }
  for (let i = baralla.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [baralla[i], baralla[j]] = [baralla[j], baralla[i]];
  }
  return baralla;
}

// L'As val 11, però passa a valer 1 si no, et passaries de 21. J, Q i K valen 10.
function puntuar(cartes) {
  let total = 0;
  let asos = 0;
  for (const { valor } of cartes) {
    if (valor === 'A') {
      total += 11;
      asos++;
    } else if (['J', 'Q', 'K'].includes(valor)) {
      total += 10;
    } else {
      total += Number(valor);
    }
  }
  while (total > 21 && asos > 0) {
    total -= 10;
    asos--;
  }
  return total;
}

// Blackjack = 21 amb les DUES primeres cartes (un As i una figura o un 10).
function esBlackjack(cartes) {
  return cartes.length === 2 && puntuar(cartes) === 21;
}

// El crupier no decideix: demana carta fins a tenir 17 o més (també amb un As que valgui 11).
function jugarCrupier(crupier, baralla) {
  while (puntuar(crupier) < 17) crupier.push(baralla.pop());
  return crupier;
}

// 'blackjack' | 'guanya' | 'empat' | 'perd'
function resultatMa(jugador, crupier) {
  const punts = puntuar(jugador);
  if (punts > 21) return 'perd';

  const bjJugador = esBlackjack(jugador);
  const bjCrupier = esBlackjack(crupier);
  if (bjJugador && bjCrupier) return 'empat';
  if (bjJugador) return 'blackjack';
  if (bjCrupier) return 'perd';

  const puntsCrupier = puntuar(crupier);
  if (puntsCrupier > 21 || punts > puntsCrupier) return 'guanya';
  if (punts === puntsCrupier) return 'empat';
  return 'perd';
}

// Fitxes que es tornen (l'aposta ja s'ha restat en començar). El blackjack paga 3 a 2.
function calcularPremi(resultat, aposta) {
  if (resultat === 'blackjack') return aposta + Math.floor((aposta * 3) / 2);
  if (resultat === 'guanya') return aposta * 2;
  if (resultat === 'empat') return aposta;
  return 0;
}

function apostaValida(aposta) {
  return Number.isInteger(aposta) && aposta >= APOSTA_MINIMA && aposta <= APOSTA_MAXIMA;
}

// El que veu el client. Mentre es juga, la segona carta del crupier va de cara avall:
// no s'envia (si no, qualsevol la podria llegir a les eines del navegador).
function vistaMa(ma) {
  const crupier = ma.acabada ? ma.crupier : [ma.crupier[0], { amagada: true }];
  return {
    taula: ma.taula,
    aposta: ma.aposta,
    jugador: ma.jugador,
    crupier,
    puntsJugador: puntuar(ma.jugador),
    puntsCrupier: puntuar(crupier.filter((c) => !c.amagada)),
    potDoblar: !ma.acabada && ma.jugador.length === 2,
    acabada: ma.acabada,
    resultat: ma.resultat,
    premi: ma.premi
  };
}

function obtenerManoBlackjack(usuarioId) {
  const ma = mans.get(usuarioId);
  return ma ? vistaMa(ma) : null;
}

function eliminarManoBlackjack(usuarioId) {
  mans.delete(usuarioId);
}

// ── Socket.IO ──

function configurarBlackjack(io, socket) {
  // Comprovacions comunes: dins del casino i a la zona del blackjack.
  function errorDeLloc() {
    const jugador = jugadores.get(socket.id);
    if (!jugador || jugador.estado !== 'casino') return 'Has d\'estar dins del casino.';
    // El servidor no es fia del client: el jugador ha de ser de veritat a la zona.
    if (jugador.zona !== 'blackjack') return 'Has de ser a una taula de blackjack.';
    return null;
  }

  // El crupier juga (si cal), es calcula el resultat i es paga. Retorna el saldo nou.
  async function acabar(ma) {
    if (puntuar(ma.jugador) <= 21) jugarCrupier(ma.crupier, ma.baralla);
    ma.acabada = true;
    ma.resultat = resultatMa(ma.jugador, ma.crupier);
    ma.premi = calcularPremi(ma.resultat, ma.aposta);
    if (mans.get(ma.usuariId) === ma) mans.delete(ma.usuariId);
    return ma.premi > 0 ? ajustarSaldo(ma.usuariId, ma.premi) : obtenirSaldo(ma.usuariId);
  }

  // La mà en joc, o l'error que cal respondre. `ocupada`: una altra acció de la mateixa mà
  // encara espera la BD (dues peticions alhora no poden acabar-la dues vegades).
  // Per acabar una mà començada n'hi ha prou d'estar al casino: si t'allunyes de la taula
  // a mitja mà, la pots acabar igualment (no perds l'aposta per haver-te mogut).
  function maEnJoc() {
    const jugador = jugadores.get(socket.id);
    if (!jugador || jugador.estado !== 'casino') return { error: 'Has d\'estar dins del casino.' };
    const ma = mans.get(socket.data.usuari.id);
    if (!ma) return { error: 'No tens cap mà en joc.' };
    if (ma.ocupada) return { error: 'Espera un moment.' };
    return { ma };
  }

  // Envolta cada acció: respon sempre (encara que el client no passi funció) i captura els errors.
  function accio(esdeveniment, fer) {
    socket.on(esdeveniment, async (datos, responder) => {
      const respondre = typeof responder === 'function' ? responder : () => {};
      try {
        respondre(await fer(datos));
      } catch (error) {
        console.error(`Error al blackjack (${esdeveniment}):`, error);
        respondre({ ok: false, error: 'No s\'ha pogut fer la jugada. Torna-ho a provar.' });
      }
    });
  }

  accio(EVENTOS.REPARTIR_BLACKJACK, async (datos) => {
    const errorLloc = errorDeLloc();
    if (errorLloc) return { ok: false, error: errorLloc };

    if (!datos || typeof datos !== 'object' ||
        typeof datos.taula !== 'string' || !TAULA_VALIDA.test(datos.taula)) {
      return { ok: false, error: 'Taula no vàlida.' };
    }
    if (!apostaValida(datos.aposta)) {
      return {
        ok: false,
        error: `L'aposta ha de ser un nombre enter entre ${APOSTA_MINIMA} i ${APOSTA_MAXIMA}.`
      };
    }
    if (mans.has(socket.data.usuari.id)) return { ok: false, error: 'Ja tens una mà en joc.' };

    const usuariId = socket.data.usuari.id;
    const baralla = crearBaralla();
    // Es reparteix com a la taula: jugador, crupier, jugador, crupier.
    const ma = {
      usuariId,
      taula: datos.taula,
      aposta: datos.aposta,
      baralla,
      jugador: [],
      crupier: [],
      acabada: false,
      resultat: null,
      premi: 0
    };
    ma.jugador.push(baralla.pop());
    ma.crupier.push(baralla.pop());
    ma.jugador.push(baralla.pop());
    ma.crupier.push(baralla.pop());

    // Es marca abans d'anar a la BD: dues peticions alhora no poden obrir dues mans.
    ma.ocupada = true;
    mans.set(usuariId, ma);
    let saldo;
    try {
      saldo = await ajustarSaldo(usuariId, -datos.aposta);
    } catch (error) {
      if (mans.get(usuariId) === ma) mans.delete(usuariId);
      if (error instanceof errors.SaldoInsuficient) return { ok: false, error: 'No tens prou fitxes.' };
      throw error;
    }
    ma.ocupada = false;

    // Amb un blackjack (del jugador o del crupier) la mà s'acaba ja.
    if (esBlackjack(ma.jugador) || esBlackjack(ma.crupier)) saldo = await acabar(ma);
    return { ok: true, ma: vistaMa(ma), saldo };
  });

  accio(EVENTOS.DEMANAR_CARTA_BLACKJACK, async () => {
    const { ma, error } = maEnJoc();
    if (error) return { ok: false, error };

    ma.jugador.push(ma.baralla.pop());
    // Amb 21 o més ja no té sentit continuar: o t'has passat o ja no pots millorar.
    const saldo = puntuar(ma.jugador) >= 21 ? await acabar(ma) : await obtenirSaldo(ma.usuariId);
    return { ok: true, ma: vistaMa(ma), saldo };
  });

  accio(EVENTOS.PLANTARSE_BLACKJACK, async () => {
    const { ma, error } = maEnJoc();
    if (error) return { ok: false, error };

    const saldo = await acabar(ma);
    return { ok: true, ma: vistaMa(ma), saldo };
  });

  accio(EVENTOS.DOBLAR_BLACKJACK, async () => {
    const { ma, error } = maEnJoc();
    if (error) return { ok: false, error };
    if (ma.jugador.length !== 2) return { ok: false, error: 'Només pots doblar amb les dues primeres cartes.' };

    ma.ocupada = true;
    try {
      await ajustarSaldo(ma.usuariId, -ma.aposta);
    } catch (error) {
      ma.ocupada = false;
      if (error instanceof errors.SaldoInsuficient) return { ok: false, error: 'No tens prou fitxes per doblar.' };
      throw error;
    }
    ma.aposta *= 2;
    ma.jugador.push(ma.baralla.pop());
    const saldo = await acabar(ma);
    return { ok: true, ma: vistaMa(ma), saldo };
  });

}

module.exports = {
  configurarBlackjack,
  crearBaralla,
  puntuar,
  esBlackjack,
  jugarCrupier,
  resultatMa,
  calcularPremi,
  apostaValida,
  vistaMa,
  obtenerManoBlackjack,
  eliminarManoBlackjack,
  APOSTA_MINIMA,
  APOSTA_MAXIMA
};
