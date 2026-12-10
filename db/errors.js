// Errors de la capa d'accés a dades. Porten un `codi` perquè qui els capturi
// (p. ex. les rutes d'autenticació, MIG-07) pugui respondre sense llegir el missatge.

class UsuariExistent extends Error {
  constructor(nom) {
    super(`Ja existeix un usuari amb el nom «${nom}»`);
    this.name = 'UsuariExistent';
    this.codi = 'USUARI_EXISTENT';
  }
}

class UsuariNoTrobat extends Error {
  constructor(id) {
    super(`No existeix cap usuari amb id ${id}`);
    this.name = 'UsuariNoTrobat';
    this.codi = 'USUARI_NO_TROBAT';
  }
}

class SaldoInsuficient extends Error {
  constructor(saldo, delta) {
    super(`Saldo insuficient: tens ${saldo} fitxes i en necessites ${-delta}`);
    this.name = 'SaldoInsuficient';
    this.codi = 'SALDO_INSUFICIENT';
  }
}

class DadesInvalides extends Error {
  constructor(missatge) {
    super(missatge);
    this.name = 'DadesInvalides';
    this.codi = 'DADES_INVALIDES';
  }
}

class RecargaNoDisponible extends Error {
  constructor(codi, missatge) {
    super(missatge);
    this.name = 'RecargaNoDisponible';
    this.codi = codi;
  }
}

module.exports = {
  UsuariExistent,
  UsuariNoTrobat,
  SaldoInsuficient,
  DadesInvalides,
  RecargaNoDisponible
};
