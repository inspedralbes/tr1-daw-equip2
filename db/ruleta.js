// Consultes de base de dades per a les rondes compartides de ruleta.
const pool = require('./pool');
const { SaldoInsuficient, UsuariNoTrobat } = require('./errors');

// Crea una partida compartida per a una taula.
async function crearPartida(mesaId, duracionSegundos) {
  const [resultado] = await pool.execute(
    `INSERT INTO partides (joc, mesa_id, estat, tanca_apostes_el)
     VALUES ('ruleta', ?, 'apostant', DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND))`,
    [mesaId, duracionSegundos]
  );

  return resultado.insertId;
}

// Descompta les fitxes i registra l'aposta en una sola transacció.
async function registrarApuesta(partidaId, usuarioId, tipo, valor, cantidad) {
  const conexion = await pool.getConnection();

  try {
    await conexion.beginTransaction();

    const [actualizacion] = await conexion.execute(
      `UPDATE usuaris
       SET saldo = saldo - ?
       WHERE id = ? AND saldo >= ?`,
      [cantidad, usuarioId, cantidad]
    );

    if (actualizacion.affectedRows === 0) {
      const [usuarios] = await conexion.execute(
        'SELECT saldo FROM usuaris WHERE id = ?',
        [usuarioId]
      );

      if (usuarios.length === 0) {
        throw new UsuariNoTrobat(usuarioId);
      }

      throw new SaldoInsuficient(usuarios[0].saldo, -cantidad);
    }

    // El valor s'inclou al tipus perquè l'esquema actual no té una columna valor.
    const tipoGuardado = `${tipo}:${valor}`;

    const [apuesta] = await conexion.execute(
      `INSERT INTO apostes (partida_id, usuari_id, tipus, quantitat)
       VALUES (?, ?, ?, ?)`,
      [partidaId, usuarioId, tipoGuardado, cantidad]
    );

    const [usuarios] = await conexion.execute(
      'SELECT saldo FROM usuaris WHERE id = ?',
      [usuarioId]
    );

    await conexion.commit();

    return {
      apuestaId: apuesta.insertId,
      saldo: usuarios[0].saldo,
    };
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
}

// Paga una aposta i desa el premi en una sola transacció.
async function pagarApuesta(apuestaId, usuarioId, premio) {
  const conexion = await pool.getConnection();

  try {
    await conexion.beginTransaction();

    const [apuestas] = await conexion.execute(
      `SELECT usuari_id, premi
       FROM apostes
       WHERE id = ?
       FOR UPDATE`,
      [apuestaId]
    );

    if (apuestas.length === 0 || apuestas[0].usuari_id !== usuarioId) {
      throw new Error('No s’ha trobat l’aposta.');
    }

    // Evita pagar dues vegades la mateixa aposta.
    if (apuestas[0].premi > 0) {
      const [usuarios] = await conexion.execute(
        'SELECT saldo FROM usuaris WHERE id = ?',
        [usuarioId]
      );

      await conexion.commit();
      return usuarios[0].saldo;
    }

    if (premio > 0) {
      await conexion.execute(
        'UPDATE usuaris SET saldo = saldo + ? WHERE id = ?',
        [premio, usuarioId]
      );
    }

    await conexion.execute(
      'UPDATE apostes SET premi = ? WHERE id = ?',
      [premio, apuestaId]
    );

    const [usuarios] = await conexion.execute(
      'SELECT saldo FROM usuaris WHERE id = ?',
      [usuarioId]
    );

    await conexion.commit();
    return usuarios[0].saldo;
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
}

// Canvia l'estat de la partida mentre la ronda està en curs.
async function actualitzarEstatPartida(partidaId, estat) {
  await pool.execute(
    'UPDATE partides SET estat = ? WHERE id = ?',
    [estat, partidaId]
  );
}

// Desa el resultat final i marca la partida com a resolta.
async function finalizarPartida(partidaId, numero, color) {
  const resultado = `${numero} ${color}`;

  await pool.execute(
    `UPDATE partides
     SET resultat = ?, estat = 'resolta', resolta_el = UTC_TIMESTAMP()
     WHERE id = ?`,
    [resultado, partidaId]
  );
}

module.exports = {
  crearPartida,
  registrarApuesta,
  pagarApuesta,
  actualitzarEstatPartida,
  finalizarPartida,
};
