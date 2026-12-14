const FINESTRA_MS = 15 * 60 * 1000;
const MAX_BUCKETS = 100000;
const ERROR_LIMIT = {
  error: 'Has fet massa peticions. Espera abans de tornar-ho a provar.',
  codigo: 'RATE_LIMITED'
};

function crearLimitadorAutenticacio({
  maxPerIp,
  maxPerCompte = 0,
  finestraMs = FINESTRA_MS,
  ara = Date.now
}) {
  const peticionsPerIp = new Map();
  const peticionsPerCompte = new Map();

  function netejarExpirats() {
    const araActual = ara();
    for (const [clau, registre] of peticionsPerIp) {
      if (araActual - registre.inici >= finestraMs) peticionsPerIp.delete(clau);
    }
    for (const [clau, registre] of peticionsPerCompte) {
      if (araActual - registre.inici >= finestraMs) peticionsPerCompte.delete(clau);
    }
  }

  function haArribatAlLimit(mapa, clau, maxim, araActual) {
    if (!maxim || !clau) return false;
    const registre = mapa.get(clau);
    if (!registre || araActual - registre.inici >= finestraMs) return false;
    return registre.intents >= maxim;
  }

  function registrarIntent(mapa, clau, araActual) {
    if (!clau) return;
    const registre = mapa.get(clau);
    if (!registre || araActual - registre.inici >= finestraMs) {
      if (!registre && mapa.size >= MAX_BUCKETS) {
        mapa.delete(mapa.keys().next().value);
      }
      mapa.set(clau, { inici: araActual, intents: 1 });
    } else {
      registre.intents++;
    }
  }

  function middleware(req, res, next) {
    const araActual = ara();
    const ip = req.ip || req.socket?.remoteAddress || 'desconeguda';
    const nomEnviat = typeof req.body?.nom === 'string'
      ? req.body.nom.trim().toLowerCase()
      : '';
    const nom = nomEnviat.length >= 2 && nomEnviat.length <= 20
      ? nomEnviat
      : '';

    const limitIp = haArribatAlLimit(peticionsPerIp, ip, maxPerIp, araActual);
    const limitCompte = haArribatAlLimit(
      peticionsPerCompte,
      nom,
      maxPerCompte,
      araActual
    );

    if (limitIp || limitCompte) {
      const registres = [
        limitIp ? peticionsPerIp.get(ip) : null,
        limitCompte ? peticionsPerCompte.get(nom) : null
      ].filter(Boolean);
      const esperaMs = Math.max(...registres.map(
        registre => finestraMs - (araActual - registre.inici)
      ));

      res.setHeader('Retry-After', String(Math.max(1, Math.ceil(esperaMs / 1000))));
      return res.status(429).json(ERROR_LIMIT);
    }

    registrarIntent(peticionsPerIp, ip, araActual);
    if (maxPerCompte) registrarIntent(peticionsPerCompte, nom, araActual);
    next();
  }

  middleware.reiniciarCompte = (nom) => {
    if (typeof nom === 'string') peticionsPerCompte.delete(nom.trim().toLowerCase());
  };

  const temporitzador = setInterval(netejarExpirats, finestraMs);
  temporitzador.unref();
  middleware.tancar = () => clearInterval(temporitzador);

  return middleware;
}

module.exports = { crearLimitadorAutenticacio, FINESTRA_MS };
