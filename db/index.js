// Punt d'entrada de la capa d'accés a dades.
const pool = require('./pool');
const usuaris = require('./usuaris');
const ruleta = require('./ruleta');
const sessions = require('./sessions');
const coincidencies = require('./coincidencies');
const estadistiques = require('./estadistiques');
const escurabutxaques = require('./escurabutxaques');
const errors = require('./errors');

module.exports = { pool, usuaris, ruleta, sessions, coincidencies, estadistiques, escurabutxaques, errors };