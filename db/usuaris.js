// Repositori d'usuaris (JOR-02). Tot el SQL d'usuaris és aquí.
// Regla: les consultes porten SEMPRE paràmetres (?), mai valors concatenats al text SQL.
const pool = require('./pool');
const {
  UsuariExistent,
  UsuariNoTrobat,
  SaldoInsuficient,
  DadesInvalides,
  RecargaNoDisponible
} = require('./errors');

const FICHAS_RECARGA = 200;
const SALDO_MAXIM_RECARGA = 50;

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

// Consulta l'estat de la recarrega sense modificar el saldo de l'usuari
async function consultarRecargaDiaria(id) {
  const [files] = await pool.execute(
    `SELECT saldo, ultima_recarrega, UTC_TIMESTAMP() AS ara
     FROM usuaris
     WHERE id = ?`,
    [id],
  );

  if (files.length === 0) throw new UsuariNoTrobat(id);

  const usuari = files[0];
  const ara = new Date(usuari.ara).getTime();
  const interval24Hores = 24 * 60 * 60 * 1000;

  const tempsRestant = usuari.ultima_recarrega
    ? Math.max(0, new Date(usuari.ultima_recarrega).getTime() + interval24Hores - ara)
    : 0;
  // Comprovem les dues condicions de MIG-11: el saldo i les 24 hores
  return {
    saldo: usuari.saldo,
    disponible: usuari.saldo < SALDO_MAXIM_RECARGA && tempsRestant === 0,
    tempsRestant,
    fichas: FICHAS_RECARGA
  };
}

// Concedeix la recàrrega només si el compte continua complint totes les condicions.
async function reclamarRecargaDiaria(id) {
  if (!Number.isInteger(id) || id <= 0) {
    throw new DadesInvalides('L’identificador de l’usuari no és vàlid');
  }

  const connexio = await pool.getConnection();
  try {
    await connexio.beginTransaction();

    // El bloqueig de fila serialitza els reclams del mateix compte, també entre servidors.
    const [files] = await connexio.execute(
      `SELECT saldo, ultima_recarrega, UTC_TIMESTAMP() AS ara
       FROM usuaris
       WHERE id = ?
       FOR UPDATE`,
      [id],
    );

    if (files.length === 0) throw new UsuariNoTrobat(id);

    const usuari = files[0];
    if (usuari.saldo >= SALDO_MAXIM_RECARGA) {
      throw new RecargaNoDisponible(
        'SALDO_NO_ELEGIBLE',
        'Només pots reclamar-la si tens menys de 50 fitxes.',
      );
    }

    const ara = new Date(usuari.ara).getTime();
    const ultimaRecarga = usuari.ultima_recarrega
      ? new Date(usuari.ultima_recarrega).getTime()
      : null;
    const interval24Hores = 24 * 60 * 60 * 1000;

    if (ultimaRecarga !== null && ara - ultimaRecarga < interval24Hores) {
      throw new RecargaNoDisponible(
        'RECARGA_EN_ESPERA',
        'La recàrrega només està disponible cada 24 hores.',
      );
    }

    // La condició també s'aplica a l'UPDATE: no s'accepta un canvi de dades entre lectures.
    const [actualitzacio] = await connexio.execute(
      `UPDATE usuaris
       SET saldo = saldo + ?, ultima_recarrega = UTC_TIMESTAMP()
       WHERE id = ?
         AND saldo < ?
         AND (ultima_recarrega IS NULL
           OR ultima_recarrega <= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR))`,
      [FICHAS_RECARGA, id, SALDO_MAXIM_RECARGA],
    );

    if (actualitzacio.affectedRows !== 1) {
      throw new Error('No s’ha pogut confirmar la recàrrega a la base de dades.');
    }

    const [saldoActualitzat] = await connexio.execute(
      'SELECT saldo FROM usuaris WHERE id = ?',
      [id],
    );
    if (saldoActualitzat.length === 0) throw new UsuariNoTrobat(id);

    await connexio.commit();
    return saldoActualitzat[0].saldo;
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

module.exports = {
  crearUsuari,
  cercarPerId,
  cercarPerNom,
  cercarCredencials,
  ajustarSaldo,
  consultarRecargaDiaria,
  reclamarRecargaDiaria,
  FICHAS_RECARGA,
  FICHAS_RECARGA,
  actualitzarFoto
};