// Rutes del login (MIG-07). Les fa servir el client de JAN-08 (client/src/services/auth.js).
//
//   POST /api/auth/registre  { nom, contrasenya }  → 201 { token, usuari }
//   POST /api/auth/login     { nom, contrasenya }  → 200 { token, usuari }
//   GET  /api/auth/jo        Authorization: Bearer <token>  → 200 { usuari }
//
// Els errors són { error, codigo }. El client tradueix el codi a un missatge en català.
// Més detalls a doc/api.md.
const express = require('express');
const { usuaris, errors } = require('../../db');
const {
  xifrarContrasenya,
  comprovarContrasenya,
  crearToken,
  requereixSessio
} = require('../config/auth');
const { crearLimitadorAutenticacio } = require('../middleware/rateLimitAuth');

const router = express.Router();
const limitarRegistre = crearLimitadorAutenticacio({ maxPerIp: 20 });
const limitarLogin = crearLimitadorAutenticacio({
  maxPerIp: 30,
  maxPerCompte: 5
});

// Fitxes amb què comença cada compte nou.
const SALDO_INICIAL = 1000;

// bcrypt només fa servir els primers 72 caràcters: més llarg no aporta res i fa més feina al servidor.
const CONTRASENYA_MINIMA = 8;
const CONTRASENYA_MAXIMA = 72;

// El que es pot enviar al client: mai el hash de la contrasenya.
function dadesPubliques(usuari) {
  return { id: usuari.id, nom: usuari.nom, saldo: usuari.saldo, foto: usuari.foto };
}

function respondreError(res, estat, codigo, missatge) {
  return res.status(estat).json({ error: missatge, codigo });
}

// Nom de 2 a 20 caràcters i contrasenya de 8 a 72: les mateixes regles que el client.
function dadesValides(cos) {
  if (!cos || typeof cos.nom !== 'string' || typeof cos.contrasenya !== 'string') return false;

  const nom = cos.nom.trim();
  return nom.length >= 2 && nom.length <= 20 &&
    cos.contrasenya.length >= CONTRASENYA_MINIMA &&
    cos.contrasenya.length <= CONTRASENYA_MAXIMA;
}

router.post('/auth/registre', limitarRegistre, async (req, res) => {
  if (!dadesValides(req.body)) {
    return respondreError(res, 400, 'DADES_INVALIDES', 'Dades no vàlides.');
  }

  try {
    const contrasenyaHash = await xifrarContrasenya(req.body.contrasenya);
    const usuari = await usuaris.crearUsuari({
      nom: req.body.nom,
      contrasenyaHash,
      saldoInicial: SALDO_INICIAL
    });

    res.status(201).json({ token: crearToken(usuari), usuari: dadesPubliques(usuari) });
  } catch (error) {
    if (error instanceof errors.UsuariExistent) {
      return respondreError(res, 409, 'USUARI_EXISTENT', 'Aquest nom ja està registrat.');
    }
    if (error instanceof errors.DadesInvalides) {
      return respondreError(res, 400, 'DADES_INVALIDES', error.message);
    }
    throw error;
  }
});

router.post('/auth/login', limitarLogin, async (req, res) => {
  if (!dadesValides(req.body)) {
    return respondreError(res, 401, 'CREDENCIALS_INCORRECTES', 'El nom o la contrasenya no són correctes.');
  }

  const credencials = await usuaris.cercarCredencials(req.body.nom.trim());
  // Si el nom no existeix també es compara (amb un hash fals), perquè trigui el mateix.
  const correcta = await comprovarContrasenya(
    req.body.contrasenya,
    credencials ? credencials.contrasenya_hash : null
  );

  // El mateix error si el nom no existeix o si la contrasenya és incorrecta.
  if (!correcta) {
    return respondreError(res, 401, 'CREDENCIALS_INCORRECTES', 'El nom o la contrasenya no són correctes.');
  }

  limitarLogin.reiniciarCompte(req.body.nom);
  const usuari = await usuaris.cercarPerId(credencials.id);
  res.json({ token: crearToken(usuari), usuari: dadesPubliques(usuari) });
});

router.get('/auth/jo', requereixSessio, async (req, res) => {
  const usuari = await usuaris.cercarPerId(req.usuari.id);

  // El token és vàlid però el compte ja no existeix.
  if (!usuari) {
    return respondreError(res, 401, 'TOKEN_INVALID', 'Sessió no vàlida o caducada.');
  }

  res.json({ usuari: dadesPubliques(usuari) });
});

module.exports = router;
