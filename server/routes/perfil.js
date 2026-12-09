const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const path = require('node:path');
const fs = require('node:fs/promises');
const { requereixSessio } = require('../config/auth');
const { usuaris } = require('../../db');
const { randomUUID } = require('node:crypto');

const router = express.Router();

// Carpeta on es desen les fotos de perfil.
const carpetaUploads = path.join(__dirname, '../../uploads');

// Formats d'imatge permesos.
const formatsPermesos = [
  'image/jpeg',
  'image/png',
  'image/webp'
];

// Configuració de la pujada de fotografies.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1
  },
  fileFilter: (req, file, callback) => {
    if (formatsPermesos.includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new Error('FORMAT_INVALID'));
    }
  }
});

// Pujar una foto de perfil (JOR-06).
router.post('/perfil/foto', requereixSessio, (req, res, next) => {
  upload.single('foto')(req, res, async (error) => {
    if (error) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: 'La imatge no pot superar els 5 MB.',
          codigo: 'FOTO_MASSA_GRAN'
        });
      }

      return res.status(400).json({
        error: 'Imatge no vàlida.',
        codigo: 'FORMAT_INVALID'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: 'Has de seleccionar una imatge.',
        codigo: 'FOTO_OBLIGATORIA'
      });
    }

    let imatge;

    // Comprovar el contingut real i convertir la imatge.
    try {
      const original = sharp(req.file.buffer, {
        limitInputPixels: 25000000
      });

      const metadata = await original.metadata();

      if (!['jpeg', 'png', 'webp'].includes(metadata.format)) {
        return res.status(400).json({
          error: 'Format d\'imatge no vàlid.',
          codigo: 'FORMAT_INVALID'
        });
      }

      imatge = await original
        .rotate()
        .resize(256, 256, { fit: 'cover' })
        .webp({ quality: 80 })
        .toBuffer();

    } catch {
      return res.status(400).json({
        error: 'El fitxer no conté una imatge vàlida.',
        codigo: 'FORMAT_INVALID'
      });
    }

    try {
      // Comprovar que el compte encara existeix.
      const usuari = await usuaris.cercarPerId(req.usuari.id);

      if (!usuari) {
        return res.status(401).json({
          error: 'Sessió no vàlida.',
          codigo: 'TOKEN_INVALID'
        });
      }

      // Crear la carpeta si encara no existeix.
      await fs.mkdir(carpetaUploads, { recursive: true });

      // Desar la foto amb l'identificador de l'usuari.
      const nomFitxer = `${usuari.id}.webp`;
      const rutaFitxer = path.join(carpetaUploads, nomFitxer);

      // Desar primer la imatge en un fitxer temporal.
    const rutaTemporal = `${rutaFitxer}.${randomUUID()}.tmp`;

        try {
         await fs.writeFile(rutaTemporal, imatge);
          await fs.rename(rutaTemporal, rutaFitxer);
        } finally {
             await fs.rm(rutaTemporal, { force: true });
        }

      // Actualitzar la ruta de la foto a la base de dades.
      const foto = `/uploads/${nomFitxer}`;
      await usuaris.actualitzarFoto(usuari.id, foto);

      res.json({
        ok: true,
        foto
      });

    } catch (error) {
      next(error);
    }
  });
});

module.exports = router;