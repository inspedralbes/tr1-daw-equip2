// Prova manual de la capa d'accés a dades (JOR-02). No forma part del servidor.
//
// Amb Docker (el servidor ja té les variables DB_*):
//   docker compose exec server node db/prova.js
// Sense Docker, amb el MySQL del compose a localhost:3307:
//   DB_HOST=localhost DB_PORT=3307 DB_NAME=casinoplaza DB_USER=casino DB_PASSWORD=<el del .env> node db/prova.js
//
// Necessita les dades de prova (docker/mysql/init/02-dades-prova.sql). Crea un usuari
// temporal «prova_...» i l'esborra en acabar.
const { pool, usuaris, errors } = require('./index');

let correctes = 0;
let fallades = 0;
function comprova(descripcio, condicio) {
  condicio ? correctes++ : fallades++;
  console.log(`${condicio ? 'OK  ' : 'FALLA'} ${descripcio}`);
}

// Executa f() i diu si llança un error del tipus esperat.
async function llanca(Tipus, f) {
  try {
    await f();
    return false;
  } catch (e) {
    return e instanceof Tipus;
  }
}

async function main() {
  const [[{ un }]] = await pool.query('SELECT 1 AS un');
  comprova('Connexió amb MySQL', un === 1);

  // --- Cercar ---
  const anna = await usuaris.cercarPerNom('anna');
  comprova('cercarPerNom troba «anna» de les dades de prova', anna?.nom === 'anna' && anna.saldo === 1500);
  comprova('La cerca no distingeix majúscules («ANNA»)', (await usuaris.cercarPerNom('ANNA'))?.id === anna.id);
  comprova('cercarPerId retorna el mateix usuari', (await usuaris.cercarPerId(anna.id))?.nom === 'anna');
  comprova('Cap resultat públic porta el hash', !('contrasenya_hash' in anna));
  comprova('cercarPerNom d\'un inexistent retorna null', (await usuaris.cercarPerNom('no-existeix')) === null);
  comprova('Un intent d\'injecció SQL com a nom no troba res', (await usuaris.cercarPerNom("x' OR '1'='1")) === null);
  const credencials = await usuaris.cercarCredencials('anna');
  comprova('cercarCredencials sí porta el hash (per al login)', credencials?.contrasenya_hash?.startsWith('$2'));

  // --- Crear ---
  const nom = `prova_${Date.now() % 1e9}`;
  try {
    const nou = await usuaris.crearUsuari({ nom, contrasenyaHash: '$2b$10$hashDeProva', saldoInicial: 100 });
    comprova('crearUsuari retorna l\'usuari amb id i saldo inicial', nou.id > 0 && nou.nom === nom && nou.saldo === 100);
    comprova('crearUsuari no retorna el hash', !('contrasenya_hash' in nou));
    comprova(
      'Nom repetit (altres majúscules) -> UsuariExistent',
      await llanca(errors.UsuariExistent, () =>
        usuaris.crearUsuari({ nom: nom.toUpperCase(), contrasenyaHash: 'x' }),
      ),
    );
    comprova(
      'Nom massa llarg -> DadesInvalides',
      await llanca(errors.DadesInvalides, () => usuaris.crearUsuari({ nom: 'n'.repeat(21), contrasenyaHash: 'x' })),
    );
    comprova(
      'Saldo inicial negatiu -> DadesInvalides',
      await llanca(errors.DadesInvalides, () =>
        usuaris.crearUsuari({ nom: 'abc', contrasenyaHash: 'x', saldoInicial: -5 }),
      ),
    );

    // --- Saldo ---
    comprova('ajustarSaldo +50 -> 150', (await usuaris.ajustarSaldo(nou.id, 50)) === 150);
    comprova('ajustarSaldo -150 -> 0', (await usuaris.ajustarSaldo(nou.id, -150)) === 0);
    comprova('ajustarSaldo 0 funciona', (await usuaris.ajustarSaldo(nou.id, 0)) === 0);
    comprova('Restar més del que hi ha -> SaldoInsuficient', await llanca(errors.SaldoInsuficient, () => usuaris.ajustarSaldo(nou.id, -1)));
    comprova('Usuari inexistent -> UsuariNoTrobat', await llanca(errors.UsuariNoTrobat, () => usuaris.ajustarSaldo(999999, 10)));
    comprova('delta decimal -> DadesInvalides', await llanca(errors.DadesInvalides, () => usuaris.ajustarSaldo(nou.id, 1.5)));

    // --- Concurrència: 10 apostes de 20 alhora amb 100 fitxes: només n'han de passar 5 ---
    await usuaris.ajustarSaldo(nou.id, 100);
    const resultats = await Promise.allSettled(Array.from({ length: 10 }, () => usuaris.ajustarSaldo(nou.id, -20)));
    const passades = resultats.filter((r) => r.status === 'fulfilled').length;
    const rebutjades = resultats.filter((r) => r.reason instanceof errors.SaldoInsuficient).length;
    const final = (await usuaris.cercarPerId(nou.id)).saldo;
    comprova('10 apostes alhora de 20 amb 100 fitxes: 5 passen i 5 es rebutgen', passades === 5 && rebutjades === 5);
    comprova('El saldo final és 0 i mai negatiu', final === 0);
  } finally {
    await pool.execute('DELETE FROM usuaris WHERE nom LIKE ?', ['prova\\_%']);
  }

  console.log(`\n${correctes} correctes, ${fallades} fallades`);
}

main()
  .catch((error) => {
    console.error('Error inesperat:', error);
    fallades++;
  })
  .finally(async () => {
    await pool.end();
    process.exit(fallades ? 1 : 0);
  });
