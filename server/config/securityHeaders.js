const CAPCALERES_SEGURETAT = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Permitted-Cross-Domain-Policies': 'none'
});

function aplicarCapcaleresSeguretat(_req, res, next) {
  for (const [nom, valor] of Object.entries(CAPCALERES_SEGURETAT)) {
    res.setHeader(nom, valor);
  }
  next();
}

function aplicarCapcaleresSocketIO(headers) {
  for (const [nom, valor] of Object.entries(CAPCALERES_SEGURETAT)) {
    headers[nom.toLowerCase()] = valor;
  }
}

module.exports = { aplicarCapcaleresSeguretat, aplicarCapcaleresSocketIO };
