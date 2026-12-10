const express = require('express');
const { requereixSessio } = require('../config/auth');
const { usuaris, sessions, estadistiques } = require('../../db');

const router = express.Router();

// Resum de l'última visita al casino.
router.get('/estadistiques/resum', requereixSessio, async (req, res) => {
  const usuariId = req.usuari.id;

  const sessio = await sessions.obtenirUltimaSessio(usuariId);

  if (!sessio) {
    return res.status(404).json({
      error: 'Encara no has visitat el casino.',
      codigo: 'SENSE_VISITES'
    });
  }

  const dades = await estadistiques.obtenirEstadistiques(
    usuariId,
    sessio.entrada_el,
    sessio.sortida_el
  );

  const companys = await estadistiques.obtenirCompanys(
    sessio.id
  );

  res.json({
    entrada_el: sessio.entrada_el,
    sortida_el: sessio.sortida_el,
    companys,
    ...dades
  });
});

// Estadístiques acumulades del perfil.
router.get('/estadistiques/perfil', requereixSessio, async (req, res) => {
  const usuariId = req.usuari.id;

  const usuari = await usuaris.cercarPerId(usuariId);

  if (!usuari) {
    return res.status(401).json({
      error: 'Sessió no vàlida.',
      codigo: 'TOKEN_INVALID'
    });
  }

  const dades = await estadistiques.obtenirEstadistiques(usuariId);
  const visites = await estadistiques.obtenirVisites(usuariId);

  res.json({
    usuari: {
      id: usuari.id,
      nom: usuari.nom,
      foto: usuari.foto,
      saldo: usuari.saldo
    },
    ...dades,
    ...visites,
    partidesPerJoc: dades.partides,
    partides: dades.partides.ruleta +
      dades.partides.escurabutxaques
  });
});

// Rànquing públic de jugadors per saldo.
router.get('/ranking', async (req, res) => {
  const ranquing = await estadistiques.obtenirRanking();

  res.json({ ranquing });
});

module.exports = router;