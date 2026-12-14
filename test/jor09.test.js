const assert = require('node:assert/strict');
const { test } = require('node:test');

// Simulem el navegador i avancem el rellotge sense obrir dispositius.
async function preparar(t) {
  const { detectarVeu } = await import('../client/src/services/detectorVeu.js');
  t.mock.timers.enable({ apis: ['setInterval'] });
  const recursos = { contextos: 0, fonts: 0, analitzadors: 0, lectures: 0 };
  class AudioContext {
    state = 'running';
    constructor() { recursos.contextos++; }
    createMediaStreamSource(stream) {
      recursos.fonts++;
      return {
        connect(node) { node.stream = stream; },
        disconnect() { recursos.fonts--; }
      };
    }
    createAnalyser() {
      recursos.analitzadors++;
      return {
        getFloatTimeDomainData(mostres) {
          recursos.lectures++;
          mostres.fill(this.stream.volum);
        },
        disconnect() { recursos.analitzadors--; }
      };
    }
    async close() { recursos.contextos--; }
  }
  global.window = Object.assign(new EventTarget(), { AudioContext });
  const sortides = [];
  t.after(() => {
    for (const sortir of sortides) sortir();
    delete global.window;
  });

  function afegir(ambMicro = true) {
    const pista = { enabled: true, muted: false, readyState: 'live' };
    const stream = Object.assign(new EventTarget(), {
      volum: 0,
      parlant: false,
      pistes: ambMicro ? [pista] : [],
      getAudioTracks() { return this.pistes; },
      getVideoTracks() { return []; }
    });
    stream.sortir = detectarVeu(stream, actiu => { stream.parlant = actiu; });
    sortides.push(stream.sortir);
    return stream;
  }
  return { afegir, recursos, avançar: ms => t.mock.timers.tick(ms) };
}

test('JOR-09: silenci, veu sense càmera, dos parlants i pauses curtes', async t => {
  const { afegir, avançar } = await preparar(t);
  const a = afegir();
  const b = afegir();
  avançar(60);
  assert.deepEqual([a.parlant, b.parlant], [false, false]);
  a.volum = 0.05;
  avançar(60);
  assert.deepEqual([a.parlant, b.parlant], [true, false]);
  a.volum = 0.02;
  b.volum = 0.07;
  avançar(360);
  assert.deepEqual([a.parlant, b.parlant], [true, true]);
  a.volum = 0;
  avançar(240);
  assert.equal(a.parlant, true);
  avançar(60);
  assert.deepEqual([a.parlant, b.parlant], [false, true]);
});

test('JOR-09: sense micro, pista afegida, silenciada, desactivada o acabada', async t => {
  const { afegir, recursos, avançar } = await preparar(t);
  const a = afegir(false);
  a.volum = 0.1;
  avançar(60);
  assert.equal(recursos.contextos, 0);
  const pista = { enabled: true, muted: false, readyState: 'live' };
  a.pistes.push(pista);
  a.dispatchEvent(new Event('addtrack'));
  avançar(60);
  assert.equal(a.parlant, true);
  pista.muted = true;
  avançar(60);
  assert.equal(a.parlant, false);
  pista.muted = false;
  pista.enabled = false;
  avançar(60);
  assert.equal(a.parlant, false);
  pista.enabled = true;
  avançar(60);
  assert.equal(a.parlant, true);
  pista.readyState = 'ended';
  avançar(60);
  assert.equal(a.parlant, false);
  assert.equal(recursos.contextos, 0);
});

test('JOR-09: entrar i sortir repetidament allibera nodes, intervals i escoltes', async t => {
  const { afegir, recursos, avançar } = await preparar(t);
  for (let i = 0; i < 30; i++) {
    const a = afegir();
    const b = afegir();
    avançar(60);
    assert.equal(recursos.contextos, 1);
    a.sortir();
    assert.equal(recursos.analitzadors, 1);
    b.sortir();
    a.dispatchEvent(new Event('addtrack'));
    assert.equal(recursos.contextos, 0);
    assert.equal(recursos.fonts, 0);
    assert.equal(recursos.analitzadors, 0);
    const lectures = recursos.lectures;
    avançar(600);
    assert.equal(recursos.lectures, lectures);
  }
});
