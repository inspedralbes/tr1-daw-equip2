// Punt d'entrada de la capa d'accés a dades.
const pool = require('./pool');
const usuaris = require('./usuaris');
const ruleta = require('./ruleta');
const errors = require('./errors');

module.exports = { pool, usuaris, ruleta, errors };
