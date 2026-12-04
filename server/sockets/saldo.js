// Saldo de fitxes de cada jugador (MIG-08). El fan servir els jocs (escurabutxaques i, més endavant, la ruleta).
//
// De moment es guarda en memòria, per socket, i cada jugador comença amb 1000 fitxes:
// les mateixes que dona el login simulat del client (JAN-08).
// Quan hi hagi l'autenticació (MIG-07), aquestes funcions llegiran i desaran usuaris.saldo a la BD,
// i la resta del codi no haurà de canviar.
const SALDO_INICIAL = 1000;

const saldos = new Map();

function obtenirSaldo(socketId) {
  if (!saldos.has(socketId)) {
    saldos.set(socketId, SALDO_INICIAL);
  }
  return saldos.get(socketId);
}

function desarSaldo(socketId, saldo) {
  saldos.set(socketId, saldo);
}

// En desconnectar-se: sense BD, el saldo es perd (amb MIG-07 ja serà a usuaris.saldo).
function oblidarSaldo(socketId) {
  saldos.delete(socketId);
}

module.exports = { SALDO_INICIAL, obtenirSaldo, desarSaldo, oblidarSaldo };
