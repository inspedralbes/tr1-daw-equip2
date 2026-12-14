// Repositori d'estadístiques del casino (JOR-08).
const pool = require('./pool');

// Calcular les estadístiques de les partides resoltes.
async function obtenirEstadistiques(
  usuariId,
  entrada = null,
  sortida = null
) {
  const parametres = [usuariId];

  let consulta = `
    SELECT
      p.joc,
      COUNT(DISTINCT p.id) AS partides,
      COUNT(a.id) AS apostes,
      SUM(a.quantitat) AS apostat,
      SUM(a.premi) AS premis,
      MAX(a.premi) AS premiMaxim
    FROM apostes a
    JOIN partides p ON p.id = a.partida_id
    WHERE a.usuari_id = ?
      AND p.estat = 'resolta'
  `;

  if (entrada) {
    consulta += ' AND a.creada_el >= ?';
    parametres.push(entrada);
  }

  if (sortida) {
    consulta += ' AND a.creada_el <= ?';
    parametres.push(sortida);
  }

  consulta += ' GROUP BY p.joc';

  const [files] = await pool.execute(consulta, parametres);

  const resultat = {
  partides: {
    ruleta: 0,
    escurabutxaques: 0
  },
  apostes: 0,
  apostat: 0,
  premis: 0,
  balanc: 0,
  premiMaxim: null
};

for (const fila of files) {
  resultat.partides[fila.joc] = Number(fila.partides);
  resultat.apostes += Number(fila.apostes);
  resultat.apostat += Number(fila.apostat);
  resultat.premis += Number(fila.premis);

  // Obtenir el premi més gran del jugador.
  resultat.premiMaxim = Math.max(
    resultat.premiMaxim ?? 0,
    Number(fila.premiMaxim)
  );
}

resultat.balanc = resultat.premis - resultat.apostat;

return resultat;
}

// Obtenir els companys d'una visita sense repetir noms.
async function obtenirCompanys(sessioId) {
  const [files] = await pool.execute(
    `SELECT DISTINCT u.nom
     FROM coincidencies c
     JOIN usuaris u ON u.id = c.amb_usuari_id
     WHERE c.sessio_id = ?
     ORDER BY u.nom`,
    [sessioId]
  );

  return files.map(fila => fila.nom);
}

// Obtenir les estadístiques de les visites d'un usuari.
async function obtenirVisites(usuariId) {
  const [files] = await pool.execute(
    `SELECT
       COUNT(*) AS visites,
       COALESCE(SUM(
         TIMESTAMPDIFF(SECOND, entrada_el, sortida_el)
       ), 0) AS durada_segons
     FROM sessions_casino
     WHERE usuari_id = ?
       AND sortida_el IS NOT NULL`,
    [usuariId]
  );

  return {
    visites: Number(files[0].visites),
    durada_segons: Number(files[0].durada_segons)
  };
}

// Obtenir els 10 jugadors amb més fitxes.
async function obtenirRanking() {
  const [files] = await pool.execute(
    `SELECT nom, foto, saldo
     FROM usuaris
     ORDER BY saldo DESC, nom ASC
     LIMIT 10`
  );

  return files.map((fila, index) => ({
    posicio: index + 1,
    ...fila
  }));
}

module.exports = {
  obtenirEstadistiques,
  obtenirCompanys,
  obtenirVisites,
  obtenirRanking
};