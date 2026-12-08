// Autenticació (MIG-07): contrasenyes xifrades amb bcrypt i tokens JWT.
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// El secret dels tokens ve del .env. Sense secret el servidor no arrenca:
// és millor no arrencar que signar tokens amb un secret que tothom coneix.
const SECRET = process.env.JWT_SECRET;

if (!SECRET) {
  throw new Error('Falta JWT_SECRET a les variables d\'entorn (.env)');
}

// Els tokens caduquen en 24 hores: després s'ha de tornar a iniciar sessió.
const DURADA_TOKEN = '24h';

// Cost de bcrypt: 10, el mateix que fan servir les dades de prova (JOR-02).
const COST_BCRYPT = 10;

function xifrarContrasenya(contrasenya) {
  return bcrypt.hash(contrasenya, COST_BCRYPT);
}

// Un hash qualsevol, fet en arrencar, per comparar-hi quan el nom no existeix. Així el login
// triga el mateix tant si el nom existeix com si no, i no es pot endevinar quins noms estan registrats.
const HASH_FALS = bcrypt.hashSync('cap-usuari-no-fa-servir-aquesta-contrasenya', COST_BCRYPT);

// Si no hi ha hash (el nom no existeix), es compara igualment amb HASH_FALS i retorna false.
async function comprovarContrasenya(contrasenya, hash) {
  const correcta = await bcrypt.compare(contrasenya, hash || HASH_FALS);
  return Boolean(hash) && correcta;
}

// Al token només hi va l'id i el nom: mai la contrasenya, ni el saldo (que canvia).
function crearToken(usuari) {
  return jwt.sign({ sub: String(usuari.id), nom: usuari.nom }, SECRET, {
    expiresIn: DURADA_TOKEN
  });
}

// Retorna { id, nom } si el token és vàlid i no ha caducat. Si no, null.
function verificarToken(token) {
  if (typeof token !== 'string' || token.length === 0) return null;

  try {
    const dades = jwt.verify(token, SECRET, { algorithms: ['HS256'] });
    return { id: Number(dades.sub), nom: dades.nom };
  } catch {
    return null;
  }
}

// Middleware d'Express per a les rutes que necessiten sessió (p. ex. les credencials del TURN, RIC-13).
// Llegeix «Authorization: Bearer <token>» i deixa l'usuari a req.usuari = { id, nom }.
function requereixSessio(req, res, next) {
  const capcalera = req.headers.authorization || '';
  const token = capcalera.startsWith('Bearer ') ? capcalera.slice(7) : null;
  const usuari = verificarToken(token);

  if (!usuari) {
    return res.status(401).json({ error: 'Sessió no vàlida o caducada.', codigo: 'TOKEN_INVALID' });
  }

  req.usuari = usuari;
  next();
}

module.exports = {
  xifrarContrasenya,
  comprovarContrasenya,
  crearToken,
  verificarToken,
  requereixSessio
};
