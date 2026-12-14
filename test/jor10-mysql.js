// Només per a la base temporal de proves, separada del casino.
const assert = require('node:assert/strict');
const express = require('express');
const { once } = require('node:events');
Object.assign(process.env, {
  DB_HOST: '127.0.0.1', DB_PORT: '33971', DB_NAME: 'jor10',
  DB_USER: 'proves', DB_PASSWORD: 'localproves', JWT_SECRET: require('node:crypto').randomUUID()
});
const { pool, sessions } = require('../db');
const { crearToken } = require('../server/config/auth');
const coincidencies = require('../server/sockets/coincidencies');
const app = express();
app.use(require('../server/routes/estadistiques'));

async function provar() {
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const participants = [];
    for (let i = 0; i < 6; i++) {
      const nom = 'J' + Date.now() + i;
      const [fila] = await pool.execute(
        'INSERT INTO usuaris (nom, contrasenya_hash) VALUES (?, ?)', [nom, 'prova']
      );
      const usuari = { id: fila.insertId, nom };
      const sessioCasinoId = await sessions.iniciarSessio(usuari.id);
      const socket = { id: nom, data: { usuari, sessioCasinoId } };
      for (const altre of participants) coincidencies.iniciar(socket, altre);
      participants.push(socket);
    }
    for (const p of participants) {
      await coincidencies.finalitzar(p.id);
      await sessions.finalitzarSessio(p.data.sessioCasinoId);
    }
    for (const p of participants) {
      const [files] = await pool.execute(
        'SELECT fi_el FROM coincidencies WHERE sessio_id = ?', [p.data.sessioCasinoId]
      );
      assert.equal(files.length, 5);
      assert.ok(files.every(f => f.fi_el));
      const resposta = await fetch('http://127.0.0.1:' + server.address().port + '/estadistiques/resum', {
        headers: { Authorization: 'Bearer ' + crearToken(p.data.usuari) }
      });
      assert.equal(resposta.status, 200);
      const resum = await resposta.json();
      assert.deepEqual(resum.companys.sort(), participants.filter(q => q !== p).map(q => q.id).sort());
    }
    console.log('30 registres tancats i 6 resums amb 5 companys cadascun');
  } finally {
    server.close();
    await pool.end();
  }
}

provar().catch(error => { console.error(error); process.exitCode = 1; });
