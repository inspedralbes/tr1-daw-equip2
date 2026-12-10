// Repositori de coincidències en videotrucades (JOR-08).
const pool = require('./pool');

// Registrar la coincidència per als dos participants.
async function iniciarCoincidencia(
  sessioA,
  usuariA,
  sessioB,
  usuariB,
  inici
) {
  const [resultat] = await pool.execute(
    `INSERT INTO coincidencies
      (sessio_id, amb_usuari_id, inici_el)
     VALUES (?, ?, ?), (?, ?, ?)`,
    [sessioA, usuariB, inici, sessioB, usuariA, inici]
  );

  return resultat.insertId;
}

// Tancar la coincidència en les dues sessions.
async function finalitzarCoincidencia(
  sessioA,
  usuariA,
  sessioB,
  usuariB,
  fi
) {
  await pool.execute(
    `UPDATE coincidencies
     SET fi_el = ?
     WHERE fi_el IS NULL
       AND (
         (sessio_id = ? AND amb_usuari_id = ?)
         OR
         (sessio_id = ? AND amb_usuari_id = ?)
       )`,
    [fi, sessioA, usuariB, sessioB, usuariA]
  );
}

module.exports = {
  iniciarCoincidencia,
  finalitzarCoincidencia
};