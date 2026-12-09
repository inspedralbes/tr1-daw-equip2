// Rètols de les zones del casino: una placa fosca amb filet daurat, el nom amb la
// lletra de píxels i l'ocupació en una fitxa. Van just a sobre dels rètols pintats
// al mapa (tots són al mig de la zona, a 30 px de dalt) i els tapen, perquè no se'n
// vegin dos de muntats.

const LLETRA = '"Press Start 2P", monospace';
const ALT = 32;
const MARGE = 10; // de la vora de la placa al text
const ESPAI = 8; // entre el nom i la fitxa

// on va el centre del rètol, respecte de dalt de la zona
export const RETOL_Y = 30;

// els rètols pintats fan uns 14 px per lletra més les vores:
// la placa ha de ser com a mínim així d'ampla per tapar-los sencers
const amplePintat = (nom) => nom.length * 14 + 30;

export function crearRetol(scene, x, y, nom) {
    const fons = scene.add.graphics().setDepth(21);

    const text = scene.add.text(0, y, nom, {
        fontFamily: LLETRA,
        fontSize: '10px',
        color: '#f6dc8b',
        resolution: 2
    }).setOrigin(0, 0.5).setDepth(22);
    text.setShadow(0, 2, '#000000', 0, false, true);

    const ocupacio = scene.add.text(0, y, '0', {
        fontFamily: 'Inter, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#1a0a0f',
        resolution: 2
    }).setOrigin(0.5).setDepth(22);

    const retol = { x, y, nom, fons, text, ocupacio, plena: false, actiu: false };
    dibuixarRetol(retol);
    return retol;
}

// Torna a pintar la placa (cal quan canvia l'ample del text o l'estat)
function dibuixarRetol(r) {
    const ampleFitxa = r.ocupacio.width + 12;
    const contingut = r.text.width + ESPAI + ampleFitxa;
    const ample = Math.max(contingut + MARGE * 2, amplePintat(r.nom));
    const esquerra = r.x - ample / 2;
    const dalt = r.y - ALT / 2;

    // el nom i la fitxa, junts al mig de la placa
    const inici = r.x - contingut / 2;
    r.text.setX(inici);
    r.ocupacio.setX(inici + r.text.width + ESPAI + ampleFitxa / 2);

    const g = r.fons;
    g.clear();
    // ombra
    g.fillStyle(0x000000, 0.45);
    g.fillRoundedRect(esquerra, dalt + 3, ample, ALT, 6);
    // placa
    g.fillStyle(0x1b0b12, 0.96);
    g.fillRoundedRect(esquerra, dalt, ample, ALT, 6);
    // filet daurat de fora (més clar si hi ets) i un de fosc per dins
    g.lineStyle(2, r.actiu ? 0xf6dc8b : 0xb8862f, 1);
    g.strokeRoundedRect(esquerra, dalt, ample, ALT, 6);
    g.lineStyle(1, 0x5a3a14, 1);
    g.strokeRoundedRect(esquerra + 3, dalt + 3, ample - 6, ALT - 6, 4);
    // la fitxa de l'ocupació: daurada, o vermella si la zona és plena
    g.fillStyle(r.plena ? 0xc0262d : 0xd4a537, 1);
    g.fillRoundedRect(inici + r.text.width + ESPAI, r.y - 8, ampleFitxa, 16, 8);
}

export function actualitzarRetol(r, quantitat, capacitat) {
    r.plena = quantitat >= capacitat;
    r.ocupacio.setText(r.plena ? `Plena ${quantitat}/${capacitat}` : `${quantitat}/${capacitat}`);
    r.ocupacio.setColor(r.plena ? '#ffffff' : '#1a0a0f');
    dibuixarRetol(r);
}

// El rètol de la zona on ets brilla una mica més
export function marcarRetol(r, actiu) {
    if (r.actiu === actiu) return;
    r.actiu = actiu;
    dibuixarRetol(r);
}

// La lletra de píxels ve de Google Fonts i pot arribar després de crear l'escena.
// Quan arriba, es tornen a mesurar els noms i es repinten les plaques.
export function quanArribiLaLletra(retols) {
    if (!document.fonts) return;
    document.fonts.load(`10px ${LLETRA}`).then(() => {
        for (const r of retols) {
            if (!r.text.scene) continue; // l'escena ja s'ha tancat
            r.text.style.update(true);
            dibuixarRetol(r);
        }
    }).catch(() => {});
}
