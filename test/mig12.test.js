const assert = require('node:assert/strict');
const { test } = require('node:test');
const { crearLimitadorAutenticacio } = require('../server/middleware/rateLimitAuth');
const {
  aplicarCapcaleresSeguretat,
  aplicarCapcaleresSocketIO
} = require('../server/config/securityHeaders');
const { validarMovimiento } = require('../server/sockets/movimiento');
const { validarSenyal, validarUnio } = require('../senyalitzacio-webrtc');

function enviarAlLimitador(limitador, ip, nom) {
  const resposta = {
    capcaleres: {},
    setHeader(nomCapcalera, valor) {
      this.capcaleres[nomCapcalera] = valor;
    },
    status(codi) {
      this.codi = codi;
      return this;
    },
    json(dades) {
      this.dades = dades;
      return this;
    }
  };
  let continuat = false;

  limitador(
    { ip, body: { nom }, socket: {} },
    resposta,
    () => { continuat = true; }
  );

  return { ...resposta, continuat };
}

test('el rate limit del login és per compte i reiniciable després d\'un login correcte', () => {
  let ara = 1000;
  const limitador = crearLimitadorAutenticacio({
    maxPerIp: 10,
    maxPerCompte: 2,
    finestraMs: 1000,
    ara: () => ara
  });

  try {
    assert.equal(enviarAlLimitador(limitador, '10.0.0.1', 'Anna').continuat, true);
    assert.equal(enviarAlLimitador(limitador, '10.0.0.2', 'anna').continuat, true);

    const bloquejada = enviarAlLimitador(limitador, '10.0.0.3', 'ANNA');
    assert.equal(bloquejada.codi, 429);
    assert.equal(bloquejada.dades.codigo, 'RATE_LIMITED');
    assert.equal(bloquejada.capcaleres['Retry-After'], '1');

    limitador.reiniciarCompte('Anna');
    assert.equal(enviarAlLimitador(limitador, '10.0.0.3', 'anna').continuat, true);

    ara += 1000;
    assert.equal(enviarAlLimitador(limitador, '10.0.0.3', 'anna').continuat, true);
  } finally {
    limitador.tancar();
  }
});

test('el rate limit per IP també limita intents amb noms diferents', () => {
  const limitador = crearLimitadorAutenticacio({
    maxPerIp: 2,
    finestraMs: 1000
  });

  try {
    assert.equal(enviarAlLimitador(limitador, '10.0.0.1', 'anna').continuat, true);
    assert.equal(enviarAlLimitador(limitador, '10.0.0.1', 'biel').continuat, true);
    assert.equal(enviarAlLimitador(limitador, '10.0.0.1', 'clara').codi, 429);
  } finally {
    limitador.tancar();
  }
});

test('les capçaleres de seguretat s\'apliquen a les respostes HTTP', () => {
  const capcaleres = {};
  let continuat = false;

  aplicarCapcaleresSeguretat({}, {
    setHeader(nom, valor) {
      capcaleres[nom] = valor;
    }
  }, () => { continuat = true; });

  assert.equal(continuat, true);
  assert.equal(capcaleres['X-Content-Type-Options'], 'nosniff');
  assert.equal(capcaleres['X-Frame-Options'], 'DENY');
  assert.equal(capcaleres['Referrer-Policy'], 'strict-origin-when-cross-origin');
});

test('les capçaleres de seguretat s\'apliquen també al transport Socket.IO', () => {
  const capcaleres = {};
  aplicarCapcaleresSocketIO(capcaleres);

  assert.equal(capcaleres['x-content-type-options'], 'nosniff');
  assert.equal(capcaleres['x-frame-options'], 'DENY');
});

test('el moviment rebutja direcció o indicador de moviment no vàlids', () => {
  const jugador = { id: 'socket-test', estado: 'casino', x: 640, y: 864 };
  const ara = Date.now();

  assert.equal(validarMovimiento(jugador, {
    x: 640,
    y: 864,
    direccio: 'amunt',
    movent: false
  }, ara), null);
  assert.equal(validarMovimiento(jugador, {
    x: 640,
    y: 864,
    direccio: 'teleport',
    movent: false
  }, ara), 'Posición no válida.');
  assert.equal(validarMovimiento(jugador, {
    x: 640,
    y: 864,
    direccio: 'amunt',
    movent: 'false'
  }, ara), 'Posición no válida.');
});

test('la unió WebRTC requereix el nom autenticat i payloads de senyal acotats', () => {
  assert.deepEqual(validarUnio({
    sala: ' taula-1 ',
    nom: 'Anna'
  }, 'Anna'), { sala: 'taula-1', nom: 'Anna' });
  assert.equal(validarUnio({ sala: 'taula-1', nom: 'Impostor' }, 'Anna'), null);
  assert.equal(validarSenyal({
    to: 'socket-2',
    sdp: { type: 'offer', sdp: 'v=0\r\n' }
  }, 'offer'), true);
  assert.equal(validarSenyal({
    to: 'socket-2',
    sdp: { type: 'answer', sdp: 'v=0\r\n' }
  }, 'offer'), false);
  assert.equal(validarSenyal({
    to: 'socket-2',
    candidate: { candidate: 'candidate:1', sdpMLineIndex: -1 }
  }, 'ice'), false);
});
