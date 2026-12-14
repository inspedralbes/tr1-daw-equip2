const EVENTOS = require('../../shared/eventos');
const { errors, usuaris } = require('../../db');
const { jugadores } = require('./jugadores');
const { estaCercaCaja } = require('../../shared/zonas');

const FICHAS_RECARGA = usuaris.FICHAS_RECARGA;

function configurarCaja(socket, opciones = {}) {
  const buscarJugador = opciones.buscarJugador ?? (id => jugadores.get(id));
  const reclamarRecarga = opciones.reclamarRecarga ?? usuaris.reclamarRecargaDiaria;
  const consultarRecarga = opciones.consultarRecarga ?? usuaris.consultarRecargaDiaria;

  socket.on(EVENTOS.RECLAMAR_RECARGA_CAJA, async (datos, responder) => {
    if (typeof datos === 'function') {
      responder = datos;
      datos = {};
    }
    if (typeof responder !== 'function') responder = () => {};

    if (
      datos !== undefined &&
      (!datos || typeof datos !== 'object' || Array.isArray(datos) || Object.keys(datos).length > 0)
    ) {
      return responder({ ok: false, error: 'Petició de recàrrega no vàlida.' });
    }

    const usuariId = socket.data.usuari?.id;
    if (!Number.isInteger(usuariId) || usuariId <= 0) {
      return responder({ ok: false, error: 'No s’ha pogut identificar el teu compte.' });
    }

    const jugador = buscarJugador(socket.id);
    if (!jugador || jugador.estado !== 'casino') {
      return responder({ ok: false, error: 'Has d’estar dins del casino.' });
    }

    if (!estaCercaCaja(jugador.x, jugador.y)) {
      return responder({ ok: false, error: 'Has d’estar a prop de la caixa.' });
    }

    try {
      const saldo = await reclamarRecarga(usuariId);
      responder({ ok: true, fichas: FICHAS_RECARGA, saldo });
    } catch (error) {
      if (error instanceof errors.RecargaNoDisponible) {
        return responder({ ok: false, codigo: error.codi, error: error.message });
      }
      if (error instanceof errors.UsuariNoTrobat) {
        return responder({ ok: false, error: 'El compte no existeix.' });
      }

      console.error('Error en la recàrrega de la caixa:', error);
      responder({ ok: false, error: 'No s’ha pogut fer la recàrrega. Torna-ho a provar.' });
    }
  });

  //Consulta la disponibilitat de la recàrrega quan s'obre la caixa(RIC-10).
  socket.on(EVENTOS.CONSULTAR_RECARGA_CAJA, async (datos, responder) => {
    if (typeof datos === 'function') {
      responder = datos;
      datos = {};
    }
    if (typeof responder !== 'function') responder = () => {};

    if (
      datos !== undefined && (!datos || typeof datos !== 'object' || Array.isArray(datos) || Object.keys(datos).length > 0)
    ) {
      return responder({ ok: false, error: 'Petició de recàrrega no vàlida.' });
    }

    const usuariId = socket.data.usuari?.id;
    if (!Number.isInteger(usuariId) || usuariId <= 0) {
      return responder({ ok: false, error: 'No s’ha pogut identificar el teu compte.' });
    }

    // Comprovem que el jugador és dins del casino i a prop de la caixa.
    const jugador = buscarJugador(socket.id);
    if (!jugador || jugador.estado !== 'casino') {
      return responder({ ok: false, error: 'Has d’estar dins del casino.' });
    }

    if (!estaCercaCaja(jugador.x, jugador.y)) {
      return responder({ ok: false, error: 'Has d’estar a prop de la caixa.' });
    }

    try {
      const estat = await consultarRecarga(usuariId);
      responder({ ok: true, ...estat });
    } catch (error) {
      if (error instanceof errors.UsuariNoTrobat) {
        return responder({ ok: false, error: 'El compte no existeix.' });
      }

      console.error('Error en la consulta de la recàrrega:', error);
      responder({ ok: false, error: 'No s’ha pogut consultar la recàrrega.' });
    }
  });
}

module.exports = { configurarCaja, FICHAS_RECARGA };
