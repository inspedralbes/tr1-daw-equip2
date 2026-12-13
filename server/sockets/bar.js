// Barra del bar: consumiciones simbólicas que se pagan con fichas.
// No dan ninguna ventaja en el juego: el bar tiene algo que hacer y los demás ven lo que tomas.
//
//   cliente → servidor: 'demanarBeguda' { producte: 'cervesa' }
//   respuesta: { ok: true, producte, saldo } o { ok: false, error }
//   servidor → todos:   'begudaServida' { id, nombre, producte, icona }
const EVENTOS = require('../../shared/eventos');
const { errors } = require('../../db');
const { jugadores } = require('./jugadores');
const { estaCercaBarra } = require('../../shared/zonas');
const { ajustarSaldo } = require('./saldo');

// La carta del bar. El cliente tiene la misma en services/bar.js (solo para pintarla):
// el precio que cuenta es siempre el de aquí.
const CARTA = {
  refresc: { nom: 'Refresc', icona: '🥤', preu: 3 },
  cervesa: { nom: 'Cervesa', icona: '🍺', preu: 5 },
  coctel: { nom: 'Còctel', icona: '🍸', preu: 15 },
  xampany: { nom: 'Xampany', icona: '🍾', preu: 50 },
};

// Tiempo mínimo entre dos consumiciones del mismo jugador (evita llenar el bar de avisos).
const ESPERA_MS = 2000;

function configurarBar(io, socket, opciones = {}) {
  const buscarJugador = opciones.buscarJugador ?? (id => jugadores.get(id));
  const cobrar = opciones.ajustarSaldo ?? ajustarSaldo;

  socket.on(EVENTOS.DEMANAR_BEGUDA, async (datos, responder) => {
    if (typeof responder !== 'function') responder = () => {};

    // Solo aceptamos { producte } y que esté en la carta.
    const valido = datos && typeof datos === 'object' && !Array.isArray(datos) &&
      Object.keys(datos).length === 1 && Object.hasOwn(CARTA, datos.producte);
    if (!valido) {
      return responder({ ok: false, error: 'Aquesta beguda no és a la carta.' });
    }

    const usuariId = socket.data.usuari?.id;
    if (!Number.isInteger(usuariId) || usuariId <= 0) {
      return responder({ ok: false, error: 'No s’ha pogut identificar el teu compte.' });
    }

    const jugador = buscarJugador(socket.id);
    if (!jugador || jugador.estado !== 'casino') {
      return responder({ ok: false, error: 'Has d’estar dins del casino.' });
    }

    // El servidor no se fía del cliente: miramos su posición guardada aquí.
    if (!estaCercaBarra(jugador.x, jugador.y)) {
      return responder({ ok: false, error: 'Has d’estar a la barra del bar.' });
    }

    const ara = Date.now();
    if (ara - (socket.data.ultimaBeguda ?? 0) < ESPERA_MS) {
      return responder({ ok: false, error: 'El cambrer encara t’està servint l’anterior.' });
    }
    socket.data.ultimaBeguda = ara;

    const producte = datos.producte;
    const { icona, preu } = CARTA[producte];

    try {
      const saldo = await cobrar(usuariId, -preu);
      responder({ ok: true, producte, saldo });
      io.emit(EVENTOS.BEGUDA_SERVIDA, { id: socket.id, nombre: jugador.nombre, producte, icona });
    } catch (error) {
      socket.data.ultimaBeguda = 0; // no ha tomado nada: puede volver a pedir enseguida
      if (error instanceof errors.SaldoInsuficient) {
        return responder({ ok: false, error: 'No tens prou fitxes.' });
      }
      if (error instanceof errors.UsuariNoTrobat) {
        return responder({ ok: false, error: 'El compte no existeix.' });
      }

      console.error('Error a la barra del bar:', error);
      responder({ ok: false, error: 'No s’ha pogut servir la beguda. Torna-ho a provar.' });
    }
  });
}

module.exports = { configurarBar, CARTA };
