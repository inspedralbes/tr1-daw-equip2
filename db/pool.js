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
});

module.exports = pool;
