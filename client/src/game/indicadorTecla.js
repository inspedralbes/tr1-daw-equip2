// Indicador «Prem E»: una placa fosca amb filet daurat, una tecla E daurada amb relleu
// i què passarà si la prems (Jugar, Recàrrega...). Surt a sobre de la màquina o del
// punt on es pot fer alguna cosa i puja i baixa una mica perquè es vegi.
// Mateix estil que els rètols de les zones (retols.js).

const LLETRA = '"Press Start 2P", monospace';
const ALT = 26;
const TECLA = 18;
const MARGE = 6; // de la vora de la placa a la tecla i al text
const ESPAI = 7; // entre la tecla i el text
const PUNXA = 5; // la punta de sota que assenyala la màquina

export function crearIndicadorTecla(scene) {
    const fons = scene.add.graphics();

    const lletra = scene.add.text(0, 0, 'E', {
        fontFamily: LLETRA,
        fontSize: '9px',
        color: '#2a1d04',
        resolution: 3
    }).setOrigin(0.5);

    const text = scene.add.text(0, 0, '', {
        fontFamily: 'Inter, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f6dc8b',
        resolution: 3
    }).setOrigin(0, 0.5);
    text.setShadow(0, 1, '#000000', 0, false, true);

    // El vaivé el fa el «cos»: el contenidor de fora el movem cada frame a sobre de la màquina
    const cos = scene.add.container(0, 0, [fons, lletra, text]);
    const indicador = scene.add.container(0, 0, [cos]).setDepth(30).setVisible(false);

    scene.tweens.add({
        targets: cos,
        y: -3,
        duration: 650,
        ease: 'Sine.easeInOut',
        yoyo: true,
        repeat: -1
    });

    function dibuixar() {
        const ample = MARGE + TECLA + ESPAI + text.width + MARGE;
        const esquerra = -ample / 2;
        const dalt = -ALT / 2;
        const g = fons;

        g.clear();
        // ombra
        g.fillStyle(0x000000, 0.45);
        g.fillRoundedRect(esquerra, dalt + 3, ample, ALT, 6);
        // placa i filet daurat
        g.fillStyle(0x1b0b12, 0.96);
        g.fillRoundedRect(esquerra, dalt, ample, ALT, 6);
        g.lineStyle(1.5, 0xd4a537, 1);
        g.strokeRoundedRect(esquerra, dalt, ample, ALT, 6);
        // la punxa de sota (tapa el filet de la base i en pinta els costats)
        g.fillStyle(0x1b0b12, 0.96);
        g.fillTriangle(-PUNXA, ALT / 2 - 1, PUNXA, ALT / 2 - 1, 0, ALT / 2 + PUNXA);
        g.lineBetween(-PUNXA, ALT / 2, 0, ALT / 2 + PUNXA);
        g.lineBetween(0, ALT / 2 + PUNXA, PUNXA, ALT / 2);
        // la tecla: la vora fosca de sota fa de relleu
        const x = esquerra + MARGE;
        g.fillStyle(0x9a7424, 1);
        g.fillRoundedRect(x, -TECLA / 2 + 1, TECLA, TECLA, 4);
        g.fillStyle(0xf6dc8b, 1);
        g.fillRoundedRect(x, -TECLA / 2 - 1, TECLA, TECLA - 2, 4);

        lletra.setPosition(x + TECLA / 2, -1);
        text.setPosition(x + TECLA + ESPAI, 0);
    }

    // Les lletres venen de Google Fonts i poden arribar més tard: quan arriben, es torna a mesurar
    if (document.fonts) {
        Promise.all([
            document.fonts.load(`9px ${LLETRA}`),
            document.fonts.load('bold 11px Inter')
        ]).then(() => {
            if (!text.scene) return; // l'escena ja s'ha tancat
            lletra.style.update(true);
            text.style.update(true);
            dibuixar();
        }).catch(() => {});
    }

    return {
        // etiqueta: el que fa la tecla. x, y: on va la punta de sota
        mostrar(etiqueta, x, y) {
            if (text.text !== etiqueta) {
                text.setText(etiqueta);
                dibuixar();
            }
            indicador.setPosition(x, y - ALT / 2 - PUNXA);
            indicador.setVisible(true);
        },
        amagar() {
            indicador.setVisible(false);
        }
    };
}
