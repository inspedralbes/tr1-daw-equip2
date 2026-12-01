// Punt d'entrada de la capa d'accés a dades: const { usuaris } = require('./db');
const pool = require('./pool');
const usuaris = require('./usuaris');
const errors = require('./errors');

module.exports = { pool, usuaris, errors };
