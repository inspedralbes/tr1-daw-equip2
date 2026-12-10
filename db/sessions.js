// Repositori de sessions del casino (JOR-08).
const pool = require('./pool');

// Registrar l'entrada d'un usuari al casino.
async function iniciarSessio(usuariId) {
  const [resultat] = await pool.execute(
    `INSERT INTO sessions_casino (usuari_id)
     VALUES (?)`,
    [usuariId]
  );

  return resultat.insertId;
}

// Registrar la sortida de l'usuari del casino.
async function finalitzarSessio(sessioId) {
  await pool.execute(
    `UPDATE sessions_casino
     SET sortida_el = CURRENT_TIMESTAMP
     WHERE id = ? AND sortida_el IS NULL`,
    [sessioId]
  );
}

// Recuperar l'última sessió d'un usuari.
async function obtenirUltimaSessio(usuariId) {
  const [files] = await pool.execute(
    `SELECT id, usuari_id, entrada_el, sortida_el
     FROM sessions_casino
     WHERE usuari_id = ?
     ORDER BY entrada_el DESC, id DESC
     LIMIT 1`,
    [usuariId]
  );

  return files[0] ?? null;
}

module.exports = {
  iniciarSessio,
  finalitzarSessio,
  obtenirUltimaSessio
};