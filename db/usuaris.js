// Repositori d'usuaris (JOR-02). Tot el SQL d'usuaris és aquí.
// Regla: les consultes porten SEMPRE paràmetres (?), mai valors concatenats al text SQL.
const pool = require('./pool');
const { UsuariExistent, UsuariNoTrobat, SaldoInsuficient, DadesInvalides } = require('./errors');

// Columnes que es poden mostrar al client. Sense contrasenya_hash.
const COLUMNES_PUBLIQUES = 'id, nom, foto, saldo, ultima_recarrega, creat_el';

/**
 * Crea un usuari. La contrasenya ja ha d'arribar xifrada amb bcrypt (MIG-07).
 * @returns l'usuari creat, sense el hash
 * @throws UsuariExistent si el nom ja és en ús (sense distingir majúscules)
 */
async function crearUsuari({ nom, contrasenyaHash, saldoInicial = 0 }) {
  nom = typeof nom === 'string' ? nom.trim() : '';
  if (nom.length < 2 || nom.length > 20) {
    throw new DadesInvalides('El nom ha de tenir entre 2 i 20 caràcters');
  }
  if (typeof contrasenyaHash !== 'string' || contrasenyaHash.length === 0) {
    throw new DadesInvalides('Falta la contrasenya xifrada');
  }
  if (!Number.isInteger(saldoInicial) || saldoInicial < 0) {
    throw new DadesInvalides('El saldo inicial ha de ser un enter igual o major que 0');
  }

  try {
    const [resultat] = await pool.execute(
      'INSERT INTO usuaris (nom, contrasenya_hash, saldo) VALUES (?, ?, ?)',
      [nom, contrasenyaHash, saldoInicial],
    );
    return await cercarPerId(resultat.insertId);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new UsuariExistent(nom);
    throw error;
  }
}

/** @returns l'usuari (sense hash) o null si no existeix */
async function cercarPerId(id) {
  const [files] = await pool.execute(`SELECT ${COLUMNES_PUBLIQUES} FROM usuaris WHERE id = ?`, [id]);
  return files[0] ?? null;
}

/** @returns l'usuari (sense hash) o null. La cerca no distingeix majúscules. */
async function cercarPerNom(nom) {
  const [files] = await pool.execute(`SELECT ${COLUMNES_PUBLIQUES} FROM usuaris WHERE nom = ?`, [nom]);
  return files[0] ?? null;
}

/**
 * NOMÉS per a l'inici de sessió: retorna també el hash perquè es pugui comparar
 * amb bcrypt. No s'ha d'enviar mai al client.
 * @returns { id, nom, contrasenya_hash } o null
 */
async function cercarCredencials(nom) {
  const [files] = await pool.execute(
    'SELECT id, nom, contrasenya_hash FROM usuaris WHERE nom = ?',
    [nom],
  );
  return files[0] ?? null;
}

/**
 * Suma (delta > 0) o resta (delta < 0) fitxes al saldo, de manera atòmica:
 * si dues apostes arriben alhora, mai es gasta més del que hi ha.
 * @returns el saldo nou
 * @throws SaldoInsuficient, UsuariNoTrobat
 */
async function ajustarSaldo(id, delta) {
  if (!Number.isInteger(delta)) throw new DadesInvalides('delta ha de ser un enter');

  const connexio = await pool.getConnection();
  try {
    await connexio.beginTransaction();

    // La condició a la mateixa UPDATE evita llegir, calcular i escriure per separat.
    const [resultat] = await connexio.execute(
      'UPDATE usuaris SET saldo = saldo + ? WHERE id = ? AND saldo + ? >= 0',
      [delta, id, delta],
    );

    // Dins la transacció, la fila queda bloquejada: aquest saldo és el que acabem de deixar.
    const [files] = await connexio.execute('SELECT saldo FROM usuaris WHERE id = ?', [id]);
    if (files.length === 0) throw new UsuariNoTrobat(id);
    if (resultat.affectedRows === 0) throw new SaldoInsuficient(files[0].saldo, delta);

    await connexio.commit();
    return files[0].saldo;
  } catch (error) {
    await connexio.rollback();
    throw error;
  } finally {
    connexio.release();
  }
}

// Actualitzar la foto de perfil d'un usuari (JOR-06).
async function actualitzarFoto(id, foto) {
  const [resultat] = await pool.execute(
    'UPDATE usuaris SET foto = ? WHERE id = ?',
    [foto, id]
  );

  if (resultat.affectedRows === 0) {
    throw new UsuariNoTrobat(id);
  }

  return await cercarPerId(id);
}

module.exports = { crearUsuari, cercarPerId, cercarPerNom, cercarCredencials, ajustarSaldo, actualitzarFoto };