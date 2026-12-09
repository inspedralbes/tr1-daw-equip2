// Ruleta compartida (MIG-09).
//
// Cada mesa tiene su propia ronda.
// El servidor controla las apuestas, el resultado y los premios.

const crypto = require('crypto');
const EVENTOS = require('../../shared/eventos');
const { jugadores } = require('./jugadores');
const {
  MESAS_RULETA,
  obtenerMesaRuleta
} = require('../../shared/zonas');
const { ruleta: dbRuleta, errors } = require('../../db');

const DURACION_APUESTAS = 20000;
<<<<<<< HEAD
=======
// Lo que gira la ruleta antes de decir el número (el panel y la animación lo necesitan).
const DURACION_GIRO = 4000;
>>>>>>> origin/dev
const APUESTA_MINIMA = 1;
const APUESTA_MAXIMA = 100;

const mesas = new Map();

// Crea la estructura inicial de una ronda.
function crearRonda(mesaId) {
  return {
    mesaId,
    partidaId: null,
    inicializacion: null,
    estado: 'apostant',
    numero: null,
    color: null,
    apuestas: [],
    apuestasPendientes: 0,
    cierre: Date.now() + DURACION_APUESTAS,
    temporizador: null,
    temporizadorSiguiente: null,
    temporizadorResolucion: null,
  };
}

// Comprueba que los datos de la apuesta son válidos.
function validarApuesta(apuesta) {
  if (!apuesta || typeof apuesta !== 'object') return false;

  const { tipo, valor, cantidad } = apuesta;

  if (
    !Number.isInteger(cantidad) ||
    cantidad < APUESTA_MINIMA ||
    cantidad > APUESTA_MAXIMA
  ) {
    return false;
  }

  switch (tipo) {
    case 'numero':
      return Number.isInteger(valor) && valor >= 0 && valor <= 36;
    case 'color':
      return ['rojo', 'negro'].includes(valor);
    case 'paridad':
      return ['par', 'impar'].includes(valor);
    case 'mitad':
      return ['bajo', 'alto'].includes(valor);
    case 'docena':
    case 'columna':
      return Number.isInteger(valor) && valor >= 1 && valor <= 3;
    default:
      return false;
  }
}

// Calcula el premio total, incluida la devolución de la apuesta.
function calcularPremio(apuesta, numero) {
  const { tipo, valor, cantidad } = apuesta;

  if (numero === 0) {
    return tipo === 'numero' && valor === 0 ? cantidad * 36 : 0;
  }

  const rojos = [
    1, 3, 5, 7, 9, 12, 14, 16, 18,
    19, 21, 23, 25, 27, 30, 32, 34, 36
  ];

  let acierto = false;
  let multiplicador = 0;

  switch (tipo) {
    case 'numero':
      acierto = numero === valor;
      multiplicador = 36;
      break;
    case 'color':
      acierto = rojos.includes(numero)
        ? valor === 'rojo'
        : valor === 'negro';
      multiplicador = 2;
      break;
    case 'paridad':
      acierto = valor === (numero % 2 === 0 ? 'par' : 'impar');
      multiplicador = 2;
      break;
    case 'mitad':
      acierto = valor === (numero <= 18 ? 'bajo' : 'alto');
      multiplicador = 2;
      break;
    case 'docena':
      acierto = Math.ceil(numero / 12) === valor;
      multiplicador = 3;
      break;
    case 'columna':
      acierto = ((numero - 1) % 3) + 1 === valor;
      multiplicador = 3;
      break;
  }

  return acierto ? cantidad * multiplicador : 0;
}

// Genera un número aleatorio seguro en el servidor.
function generarResultado() {
  const numero = crypto.randomInt(0, 37);

  const rojos = [
    1, 3, 5, 7, 9, 12, 14, 16, 18,
    19, 21, 23, 25, 27, 30, 32, 34, 36
  ];

  return {
    numero,
    color: numero === 0
      ? 'verde'
      : rojos.includes(numero) ? 'rojo' : 'negro'
  };
}

// Envía las apuestas y el estado actual a todos los jugadores de la mesa.
<<<<<<< HEAD
function difundirEstado(io, ronda) {
  io.to(ronda.mesaId).emit(EVENTOS.ESTADO_MESA_RULETA, {
    mesaId: ronda.mesaId,
    estado: ronda.estado,
    cierre: ronda.cierre,
=======
// El número solo va cuando la ronda ya está resuelta (para quien llega en la pausa).
function difundirEstado(io, ronda) {
  io.to(ronda.mesaId).emit(EVENTOS.ESTADO_MESA_RULETA, {
    mesaId: ronda.mesaId,
    partidaId: ronda.partidaId,
    estado: ronda.estado,
    cierre: ronda.cierre,
    numero: ronda.estado === 'resolta' ? ronda.numero : null,
    color: ronda.estado === 'resolta' ? ronda.color : null,
>>>>>>> origin/dev
    apuestas: ronda.apuestas.map(apuesta => ({
      usuarioId: apuesta.usuarioId,
      jugador: apuesta.jugador,
      tipo: apuesta.tipo,
      valor: apuesta.valor,
      cantidad: apuesta.cantidad,
      premio: apuesta.premio,
      saldo: apuesta.saldo,
      pagoCorrecto: apuesta.pagoCorrecto
    }))
  });
}

// Inicia una ronda. La promesa de inicialización evita que dos
// jugadores creen dos partidas al entrar simultáneamente.
async function iniciarRonda(io, mesaId) {
  const rondaAnterior = mesas.get(mesaId);

  if (rondaAnterior) {
    if (rondaAnterior.estado !== 'resolta') {
      if (rondaAnterior.inicializacion) {
        await rondaAnterior.inicializacion;
      }
      return rondaAnterior;
    }

    if (rondaAnterior.temporizadorSiguiente) {
      return rondaAnterior;
    }
  }

  const ronda = crearRonda(mesaId);
  mesas.set(mesaId, ronda);

  try {
    ronda.inicializacion = dbRuleta.crearPartida(
      mesaId,
      DURACION_APUESTAS / 1000
    );

    ronda.partidaId = await ronda.inicializacion;
    ronda.inicializacion = null;

    difundirEstado(io, ronda);

    ronda.temporizador = setTimeout(() => {
      resolverRonda(io, mesaId).catch(error => {
        console.error('Error resolviendo la ruleta:', error);
      });
    }, Math.max(0, ronda.cierre - Date.now()));

    return ronda;
  } catch (error) {
    if (mesas.get(mesaId) === ronda) {
      mesas.delete(mesaId);
    }
    throw error;
  }
}

// Resuelve la ronda cuando han terminado todas las apuestas pendientes.
async function resolverRonda(io, mesaId) {
  const ronda = mesas.get(mesaId);

  if (!ronda || ronda.estado !== 'apostant') return;

  if (ronda.apuestasPendientes > 0) {
    if (!ronda.temporizadorResolucion) {
      ronda.temporizadorResolucion = setTimeout(() => {
        ronda.temporizadorResolucion = null;
        resolverRonda(io, mesaId).catch(error => {
          console.error('Error resolviendo la ruleta:', error);
        });
      }, 50);
    }
    return;
  }

  ronda.estado = 'girant';
  difundirEstado(io, ronda);

<<<<<<< HEAD
=======
  // Dejamos girar la ruleta unos segundos antes de decir el número.
  await new Promise(resolver => setTimeout(resolver, DURACION_GIRO));

>>>>>>> origin/dev
  try {
    await dbRuleta.actualitzarEstatPartida(ronda.partidaId, 'girant');
  } catch (error) {
    console.error('Error actualizando la partida:', error);
  }

  const resultado = generarResultado();
  ronda.numero = resultado.numero;
  ronda.color = resultado.color;

  // Calcula y abona los premios de las apuestas ganadoras.
  for (const apuesta of ronda.apuestas) {
    const premio = calcularPremio(apuesta, resultado.numero);

    apuesta.premio = 0;
    apuesta.pagoCorrecto = true;

    if (premio > 0) {
      try {
        apuesta.saldo = await dbRuleta.pagarApuesta(
          apuesta.apuestaId,
          apuesta.usuarioId,
          premio
        );
        apuesta.premio = premio;
      } catch (error) {
        apuesta.pagoCorrecto = false;
        console.error('Error pagando apuesta:', apuesta.usuarioId, error);
      }
    }
  }

  // Guarda el resultado final de la partida.
  try {
    await dbRuleta.finalizarPartida(
      ronda.partidaId,
      resultado.numero,
      resultado.color
    );
  } catch (error) {
    console.error('Error guardando el resultado:', error);
  }

  ronda.estado = 'resolta';

  io.to(mesaId).emit(EVENTOS.RESULTADO_RULETA, {
    mesaId,
    numero: resultado.numero,
    color: resultado.color,
    apuestas: ronda.apuestas.map(apuesta => ({
      usuarioId: apuesta.usuarioId,
      jugador: apuesta.jugador,
      tipo: apuesta.tipo,
      valor: apuesta.valor,
      cantidad: apuesta.cantidad,
      premio: apuesta.premio,
      saldo: apuesta.saldo,
      pagoCorrecto: apuesta.pagoCorrecto
    }))
  });

  // Espera cinco segundos antes de abrir otra ronda.
  ronda.temporizadorSiguiente = setTimeout(() => {
    if (mesas.get(mesaId) !== ronda) return;

    ronda.temporizadorSiguiente = null;

<<<<<<< HEAD
=======
    // Si ya no queda nadie en la mesa, no abrimos otra ronda (así no se llenan
    // las partidas vacías). Empezará otra cuando alguien se acerque.
    if (!io.sockets.adapter.rooms.get(mesaId)?.size) {
      mesas.delete(mesaId);
      return;
    }

>>>>>>> origin/dev
    iniciarRonda(io, mesaId).catch(error => {
      console.error('Error iniciando otra ronda:', error);
    });
  }, 5000);
}

<<<<<<< HEAD
=======
// Mete al jugador en la sala de una mesa y le manda el estado de la ronda
// (si no hay ninguna en marcha, empieza una).
async function entrarEnMesa(io, socket, mesaId) {
  for (const mesa of MESAS_RULETA) {
    if (mesa.id !== mesaId) socket.leave(mesa.id);
  }

  socket.join(mesaId);

  const ronda = await iniciarRonda(io, mesaId);
  difundirEstado(io, ronda);
  return ronda;
}

// Saca al jugador de la sala y le avisa de que ya no está en ninguna mesa.
function salirDeMesa(socket, mesaId) {
  socket.leave(mesaId);
  socket.emit(EVENTOS.ESTADO_MESA_RULETA, { mesaId: null });
}

>>>>>>> origin/dev
// Registra los eventos de ruleta de la conexión actual.
function configurarRuleta(io, socket) {

  // El servidor determina la mesa mediante la posición del jugador.
  socket.on(EVENTOS.ENTRAR_MESA_RULETA, async (datos, responder) => {
    if (typeof datos === 'function') responder = datos;
    if (typeof responder !== 'function') responder = () => {};

    const jugador = jugadores.get(socket.id);

    if (!jugador || jugador.estado !== 'casino') {
      return responder({
        ok: false,
        error: 'Has d\'estar dins del casino.'
      });
    }

    const mesaId = obtenerMesaRuleta(jugador.x, jugador.y);

    if (!mesaId) {
      return responder({
        ok: false,
        error: 'Has d\'estar a prop d\'una taula de ruleta.'
      });
    }

<<<<<<< HEAD
    for (const mesa of MESAS_RULETA) {
      if (mesa.id !== mesaId) socket.leave(mesa.id);
    }

    socket.join(mesaId);

    try {
      const ronda = await iniciarRonda(io, mesaId);

      responder({ ok: true, mesaId });
      difundirEstado(io, ronda);
=======
    try {
      await entrarEnMesa(io, socket, mesaId);
      responder({ ok: true, mesaId });
>>>>>>> origin/dev
    } catch (error) {
      console.error('Error entrando en la ruleta:', error);
      socket.leave(mesaId);

      responder({
        ok: false,
        error: 'No s\'ha pogut iniciar la taula de ruleta.'
      });
    }
  });

  // Valida, cobra y registra una apuesta.
  socket.on(EVENTOS.APOSTAR_RULETA, async (datos, responder) => {
    if (typeof responder !== 'function') responder = () => {};

    const jugador = jugadores.get(socket.id);

    if (!jugador || jugador.estado !== 'casino') {
      return responder({
        ok: false,
        error: 'Has d\'estar dins del casino.'
      });
    }

    const mesaId = obtenerMesaRuleta(jugador.x, jugador.y);
    const ronda = mesaId ? mesas.get(mesaId) : null;

    if (!ronda || !socket.rooms.has(mesaId)) {
      return responder({
        ok: false,
        error: 'No estàs dins d\'una taula de ruleta.'
      });
    }

    if (
      ronda.estado !== 'apostant' ||
      Date.now() >= ronda.cierre ||
      !ronda.partidaId
    ) {
      if (ronda.estado === 'apostant') {
        resolverRonda(io, mesaId).catch(error => {
          console.error('Error cerrando la ronda:', error);
        });
      }

      return responder({
        ok: false,
        error: 'Les apostes estan tancades.'
      });
    }

    if (!validarApuesta(datos)) {
      return responder({
        ok: false,
        error: 'Aposta no vàlida.'
      });
    }

    const usuarioId = socket.data.usuari?.id;

    if (!Number.isInteger(usuarioId)) {
      return responder({
        ok: false,
        error: 'No s\'ha pogut identificar el teu compte.'
      });
    }

    ronda.apuestasPendientes++;

    try {
      // El cobro y el registro se realizan juntos en MySQL.
      const registro = await dbRuleta.registrarApuesta(
        ronda.partidaId,
        usuarioId,
        datos.tipo,
        datos.valor,
        datos.cantidad
      );

      ronda.apuestas.push({
        apuestaId: registro.apuestaId,
        usuarioId,
        jugador: jugador.nombre,
        tipo: datos.tipo,
        valor: datos.valor,
        cantidad: datos.cantidad,
        premio: 0,
        saldo: registro.saldo,
        pagoCorrecto: true
      });

      difundirEstado(io, ronda);

      responder({
        ok: true,
        saldo: registro.saldo
      });
    } catch (error) {
      if (error instanceof errors.SaldoInsuficient) {
        return responder({
          ok: false,
          error: 'No tens prou fitxes.'
        });
      }

      console.error('Error registrando apuesta:', error);

      responder({
        ok: false,
        error: 'No s\'ha pogut registrar l\'aposta.'
      });
    } finally {
      ronda.apuestasPendientes--;

      if (
        ronda.apuestasPendientes === 0 &&
        ronda.estado === 'apostant' &&
        Date.now() >= ronda.cierre
      ) {
        if (ronda.temporizadorResolucion) {
          clearTimeout(ronda.temporizadorResolucion);
          ronda.temporizadorResolucion = null;
        }

        resolverRonda(io, mesaId).catch(error => {
          console.error('Error resolviendo la ronda:', error);
        });
      }
    }
  });
}

module.exports = {
  configurarRuleta,
<<<<<<< HEAD
=======
  entrarEnMesa,
  salirDeMesa,
>>>>>>> origin/dev
  validarApuesta,
  calcularPremio,
  generarResultado
};
