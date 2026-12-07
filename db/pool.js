// Pool de connexions a MySQL (JOR-02). Un únic pool per a tot el servidor:
// cada consulta agafa una connexió lliure i la retorna en acabar.
// Les variables DB_* les posa docker-compose.yml (vénen del .env).
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  timezone: 'Z', // les dates es llegeixen com a UTC
  // MySQL 8.4 fa servir caching_sha2_password: el primer cop que s'hi connecta un usuari sense TLS,
  // el client necessita la clau pública RSA del servidor, i mysql2 no la demana si no se li diu.
  // És segur perquè el servidor i MySQL només es parlen per la xarxa interna de Docker
  // (a producció MySQL no publica cap port), on ningú pot canviar la clau pel camí.
  allowPublicKeyRetrieval: true,
});

module.exports = pool;
