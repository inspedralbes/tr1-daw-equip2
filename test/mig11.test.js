const assert = require('node:assert/strict');
const { test } = require('node:test');
const pool = require('../db/pool');
const { errors, usuaris } = require('../db');
const EVENTOS = require('../shared/eventos');
const { configurarCaja } = require('../server/sockets/caja');
const { PUNTO_CAJA, RADIO_CAJA } = require('../shared/zonas');

const INTERVAL_24_HORAS = 24 * 60 * 60 * 1000;

function crearBaseFalsa(datosIniciales, { errorEnUpdate = false } = {}) {
  const estado = {
    existe: true,
    saldo: datosIniciales.saldo,
    ultima_recarrega: datosIniciales.ultima_recarrega,
    ara: datosIniciales.ara,
    id: datosIniciales.id ?? 73,
    rollback: 0
  };
  let colaBloqueig = Promise.resolve();

  async function getConnection() {
    let alliberarBloqueig = null;
    let estatAnterior = null;

    return {
      async beginTransaction() {
        const anterior = colaBloqueig;
        let alliberar;
        colaBloqueig = new Promise((resolve) => { alliberar = resolve; });
        await anterior;
        alliberarBloqueig = alliberar;
        estatAnterior = {
          saldo: estado.saldo,
          ultima_recarrega: estado.ultima_recarrega
        };
      },
      async execute(sql, parametres) {
        if (sql.includes('SELECT saldo, ultima_recarrega')) {
          assert.match(sql, /FOR UPDATE/);
          if (!estado.existe || parametres[0] !== estado.id) return [[], []];
          return [[{
            saldo: estado.saldo,
            ultima_recarrega: estado.ultima_recarrega,
            ara: estado.ara
          }], []];
        }

        if (sql.includes('UPDATE usuaris')) {
          assert.match(sql, /DATE_SUB\(UTC_TIMESTAMP\(\), INTERVAL 24 HOUR\)/);
          if (errorEnUpdate) throw new Error('Database offline');
          const [importRecarga, id, saldoMaxim] = parametres;
          const ultima = estado.ultima_recarrega?.getTime();
          const intervalComplert = ultima === undefined ||
            estado.ara.getTime() - ultima >= INTERVAL_24_HORAS;
          const elegible = estado.existe &&
            id === estado.id &&
            estado.saldo < saldoMaxim &&
            intervalComplert;

          if (!elegible) return [{ affectedRows: 0 }, []];
          estado.saldo += importRecarga;
          estado.ultima_recarrega = estado.ara;
          return [{ affectedRows: 1 }, []];
        }

        if (sql.includes('SELECT saldo FROM usuaris')) {
          return [[{ saldo: estado.saldo }], []];
        }

        throw new Error(`Consulta no prevista a la base falsa: ${sql}`);
      },
      async commit() {
        alliberarBloqueig?.();
        alliberarBloqueig = null;
      },
      async rollback() {
        estado.rollback++;
        if (estatAnterior) Object.assign(estado, estatAnterior);
        alliberarBloqueig?.();
        alliberarBloqueig = null;
      },
      release() {}
    };
  }

  return { estado, getConnection };
}

function instalarBaseFalsa(t, datos, opciones) {
  const base = crearBaseFalsa(datos, opciones);
  const getConnectionOriginal = pool.getConnection;
  pool.getConnection = base.getConnection;
  t.after(() => { pool.getConnection = getConnectionOriginal; });
  return base;
}

function crearSocket(usuario) {
  const listeners = new Map();
  return {
    id: 'socket-test',
    data: usuario ? { usuari: usuario } : {},
    on(evento, handler) {
      listeners.set(evento, handler);
    },
    async reclamar(datos = {}) {
      const handler = listeners.get(EVENTOS.RECLAMAR_RECARGA_CAJA);
      assert.ok(handler, 'No se ha registrado el evento de recarga');
      return new Promise((resolve) => handler(datos, resolve));
    }
  };
}

function jugadorEnCaja(offset = 0) {
  return {
    estado: 'casino',
    x: PUNTO_CAJA.x + offset,
    y: PUNTO_CAJA.y
  };
}

test('la primera recarga concede 200 fichas con saldo 0 o 49 y rechaza desde 50', async (t) => {
  const ahora = new Date('2026-12-10T12:00:00.000Z');
  const base = instalarBaseFalsa(t, { saldo: 0, ultima_recarrega: null, ara: ahora });

  for (const saldo of [0, 49]) {
    base.estado.saldo = saldo;
    base.estado.ultima_recarrega = null;
    assert.equal(await usuaris.reclamarRecargaDiaria(base.estado.id), saldo + 200);
    assert.equal(base.estado.saldo, saldo + 200);
    assert.equal(base.estado.ultima_recarrega, ahora);
  }

  for (const saldo of [50, 800]) {
    base.estado.saldo = saldo;
    base.estado.ultima_recarrega = null;
    await assert.rejects(
      usuaris.reclamarRecargaDiaria(base.estado.id),
      (error) => error instanceof errors.RecargaNoDisponible &&
        error.codi === 'SALDO_NO_ELEGIBLE',
    );
    assert.equal(base.estado.saldo, saldo);
    assert.equal(base.estado.ultima_recarrega, null);
  }
});

test('no permite reclamar antes de 24 horas y permite hacerlo al cumplirlas', async (t) => {
  const ahora = new Date('2026-12-10T12:00:00.000Z');
  const ultima = new Date(ahora.getTime() - INTERVAL_24_HORAS + 1);
  const base = instalarBaseFalsa(t, { saldo: 49, ultima_recarrega: ultima, ara: ahora });

  await assert.rejects(
    usuaris.reclamarRecargaDiaria(base.estado.id),
    (error) => error instanceof errors.RecargaNoDisponible &&
      error.codi === 'RECARGA_EN_ESPERA',
  );
  assert.equal(base.estado.saldo, 49);
  assert.equal(base.estado.ultima_recarrega, ultima);

  base.estado.ultima_recarrega = new Date(ahora.getTime() - INTERVAL_24_HORAS);
  assert.equal(await usuaris.reclamarRecargaDiaria(base.estado.id), 249);
  assert.equal(base.estado.ultima_recarrega, ahora);
});

test('dos reclamaciones simultáneas solo conceden una recarga', async (t) => {
  const ahora = new Date('2026-12-10T12:00:00.000Z');
  const base = instalarBaseFalsa(t, { saldo: 0, ultima_recarrega: null, ara: ahora });

  const resultados = await Promise.allSettled([
    usuaris.reclamarRecargaDiaria(base.estado.id),
    usuaris.reclamarRecargaDiaria(base.estado.id)
  ]);

  assert.equal(resultados.filter((resultado) => resultado.status === 'fulfilled').length, 1);
  assert.equal(resultados.filter((resultado) => resultado.status === 'rejected').length, 1);
  assert.equal(base.estado.saldo, 200);
  assert.equal(base.estado.ultima_recarrega, ahora);
});

test('un error de MySQL hace rollback y se propaga', async (t) => {
  const ahora = new Date('2026-12-10T12:00:00.000Z');
  const base = instalarBaseFalsa(
    t,
    { saldo: 0, ultima_recarrega: null, ara: ahora },
    { errorEnUpdate: true },
  );

  await assert.rejects(usuaris.reclamarRecargaDiaria(base.estado.id), /Database offline/);
  assert.equal(base.estado.rollback, 1);
  assert.equal(base.estado.saldo, 0);
  assert.equal(base.estado.ultima_recarrega, null);
});

test('el servidor requiere identidad y posición de caja almacenadas, no datos del cliente', async () => {
  let llamadasRecarga = 0;
  let usuarioRecargado = null;
  const opciones = {
    buscarJugador: () => jugadorEnCaja(),
    reclamarRecarga: async (id) => {
      llamadasRecarga++;
      usuarioRecargado = id;
      return 225;
    }
  };

  const anonimo = crearSocket(null);
  configurarCaja(anonimo, opciones);
  assert.equal((await anonimo.reclamar()).ok, false);
  assert.equal(llamadasRecarga, 0);

  const fueraDeCaja = crearSocket({ id: 8 });
  configurarCaja(fueraDeCaja, {
    ...opciones,
    buscarJugador: () => jugadorEnCaja(RADIO_CAJA + 1)
  });
  assert.equal((await fueraDeCaja.reclamar()).error, 'Has d’estar a prop de la caixa.');
  assert.equal(llamadasRecarga, 0);

  const jugador = crearSocket({ id: 8 });
  configurarCaja(jugador, opciones);
  const respuesta = await jugador.reclamar({});
  assert.deepEqual(respuesta, { ok: true, fichas: 200, saldo: 225 });
  assert.equal(usuarioRecargado, 8);

  const payloadManipulat = crearSocket({ id: 8 });
  configurarCaja(payloadManipulat, opciones);
  assert.equal(
    (await payloadManipulat.reclamar({
      usuarioId: 99,
      saldo: 0,
      fichas: 100000,
      x: PUNTO_CAJA.x,
      y: PUNTO_CAJA.y
    })).ok,
    false,
  );
  assert.equal(llamadasRecarga, 1);
});

test('un error de base de datos se devuelve como error al cliente', async () => {
  const socket = crearSocket({ id: 8 });
  configurarCaja(socket, {
    buscarJugador: () => jugadorEnCaja(),
    reclamarRecarga: async () => { throw new Error('Database offline'); }
  });
  const errorOriginal = console.error;
  console.error = () => {};
  try {
    const respuesta = await socket.reclamar({});
    assert.equal(respuesta.ok, false);
    assert.equal(respuesta.error, 'No s’ha pogut fer la recàrrega. Torna-ho a provar.');
  } finally {
    console.error = errorOriginal;
  }
});
