const pool = require('./pool');
const { SaldoInsuficient, UsuariNoTrobat } = require('./errors');

// Desar la tirada i actualitzar el saldo en una transacció.
async function registrarTirada(usuariId, aposta, rodets, premi) {
  const connexio = await pool.getConnection();

  try {
    await connexio.beginTransaction();

    const [files] = await connexio.execute(
      'SELECT saldo FROM usuaris WHERE id = ? FOR UPDATE',
      [usuariId]
    );

    if (files.length === 0) {
      throw new UsuariNoTrobat(usuariId);
    }

    if (files[0].saldo < aposta) {
      throw new SaldoInsuficient(files[0].saldo, -aposta);
    }

    const saldoNou = files[0].saldo - aposta + premi;

    await connexio.execute(
      'UPDATE usuaris SET saldo = ? WHERE id = ?',
      [saldoNou, usuariId]
    );

    // Desar el resultat de la partida.
    const [partida] = await connexio.execute(
      `INSERT INTO partides (joc, resultat, estat)
       VALUES ('escurabutxaques', ?, 'resolta')`,
      [rodets.join(' ')]
    );

    // Desar l'aposta i el premi.
    await connexio.execute(
      `INSERT INTO apostes
        (partida_id, usuari_id, tipus, quantitat, premi)
       VALUES (?, ?, ?, ?, ?)`,
      [partida.insertId, usuariId, 'tirada', aposta, premi]
    );

    await connexio.commit();

    return saldoNou;

  } catch (error) {
    await connexio.rollback();
    throw error;
  } finally {
    connexio.release();
  }
}

module.exports = { registrarTirada };