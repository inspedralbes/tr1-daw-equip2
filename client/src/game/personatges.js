// Personatges LPC del casino: un per cada avatar de la pantalla d'entrada (data/avatares.js).
// Cada fulla és l'animació de caminar: 9 fotogrames de 64x64 per fila i 4 files
// (amunt, esquerra, avall, dreta). El fotograma 0 de cada fila és la postura quieta.
// Crèdits i llicència: public/assets/sprites/personatges/CREDITS.md
import { AVATARES, urlPersonatge } from '../data/avatares.js';

const MIDA = 64;
const PER_FILA = 9;
const FILA = { amunt: 0, esquerra: 1, avall: 2, dreta: 3 };

// La textura de cada personatge es diu com l'id de l'avatar ('avatar-1'...)
export function carregarPersonatges(scene) {
    for (const avatar of AVATARES) {
        scene.load.spritesheet(avatar.id, urlPersonatge(avatar.id), {
            frameWidth: MIDA,
            frameHeight: MIDA
        });
    }
}

// Una animació de caminar per personatge i direcció ('avatar-1-caminar-avall'...)
export function crearAnimacionsPersonatges(scene) {
    for (const avatar of AVATARES) {
        for (const [direccio, fila] of Object.entries(FILA)) {
            const clau = animacioCaminar(avatar.id, direccio);
            if (scene.anims.exists(clau)) continue; // si l'escena es torna a crear

            scene.anims.create({
                key: clau,
                frames: scene.anims.generateFrameNumbers(avatar.id, {
                    start: fila * PER_FILA + 1,
                    end: fila * PER_FILA + 8
                }),
                frameRate: 12,
                repeat: -1
            });
        }
    }
}

// Si l'avatar no existeix (buit o un id antic), fem servir el primer
export function clauAvatar(scene, id) {
    return id && scene.textures.exists(id) ? id : AVATARES[0].id;
}

export function animacioCaminar(avatar, direccio) {
    return `${avatar}-caminar-${direccio}`;
}

export function fotogramaQuiet(direccio) {
    return (FILA[direccio] ?? FILA.avall) * PER_FILA;
}

// Color del jugador ('#d4a017') en el format de Phaser (0xd4a017)
export function colorPhaser(color) {
    return Number((color || '#ffffff').replace('#', '0x'));
}

// Posició de l'anell de color, del nom i de les icones de la trucada
// respecte del centre del personatge
export const PEUS_Y = 27;
export const NOM_Y = -36;
export const ICONES_Y = -54;
