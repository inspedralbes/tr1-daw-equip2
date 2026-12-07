// Saldo de fitxes de cada jugador (MIG-08). És el del seu compte, a la BD (usuaris.saldo):
// es conserva entre sessions i el comparteixen tots els jocs.
//
// El compte de cada socket el posa el middleware d'autenticació (MIG-07): socket.data.usuari.id.
const { usuaris } = require('../../db');

async function obtenirSaldo(usuariId) {
  const usuari = await usuaris.cercarPerId(usuariId);
  return usuari ? usuari.saldo : 0;
}

// Suma (delta > 0) o resta (delta < 0) fitxes de manera atòmica i retorna el saldo nou.
// Si no n'hi ha prou, llança db/errors SaldoInsuficient i no canvia res (JOR-02).
function ajustarSaldo(usuariId, delta) {
  return usuaris.ajustarSaldo(usuariId, delta);
}

module.exports = { obtenirSaldo, ajustarSaldo };
