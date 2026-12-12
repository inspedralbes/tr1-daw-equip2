import Phaser from 'phaser';
import { eventBus } from '../services/eventBus.js';
import { colorDe } from '../data/ruleta.js';

export class Ruleta {
    constructor(scene) {
        this.scene = scene;
        this.taules = new Map();

        this.rebreEstat = (estat) => this.actualitzar(estat);
        eventBus.on('ruleta:estat', this.rebreEstat);
        this.rebreResultat = (dades) => this.mostrarResultat(dades);
        eventBus.on('ruleta:resultatPersonal', this.rebreResultat);
    }
    // Dibuix de la ruleta  amb les 37 caselles i els seus números.
    crear(nom, x, y) {
        const s = this.scene;
        const grafic = s.add.graphics();
        const numeros = [];

        NUMEROS_RODA.forEach((numero, i) => {
            const angle = -90 + i * ANGLE_CASELLA;
            const inici = Phaser.Math.DegToRad(angle - ANGLE_CASELLA / 2);
            const fi = Phaser.Math.DegToRad(angle + ANGLE_CASELLA / 2);

            grafic.fillStyle(COLORS_RODA[colorDe(numero)], 1);
            grafic.beginPath();
            grafic.moveTo(0, 0);
            grafic.arc(0, 0, RADI_RODA, inici, fi);
            grafic.closePath();
            grafic.fillPath();

            grafic.lineStyle(0.5, 0xd4a537, 1);
            grafic.strokePath();

            const radians = Phaser.Math.DegToRad(angle);

            const text = s.add.text(
                Math.cos(radians) * (RADI_RODA - 9),
                Math.sin(radians) * (RADI_RODA - 9),
                String(numero),
                {
                    fontSize: '8px',
                    color: '#ffffff'
                }
            ).setOrigin(0.5);

            text.setAngle(i * ANGLE_CASELLA);
            numeros.push(text);
        });

        // Dibuixem el centre i la vora de la roda
        grafic.fillStyle(0x263e35, 1);
        grafic.fillCircle(0, 0, RADI_RODA - 19);

        grafic.lineStyle(2, 0xd4a537, 1);
        grafic.strokeCircle(0, 0, RADI_RODA);
        grafic.strokeCircle(0, 0, RADI_RODA - 19);
        grafic.fillStyle(0xd4a537, 1);
        grafic.fillCircle(0, 0, 10);

        const roda = s.add.container(0, 0, [grafic, ...numeros]);

        // Creem l'indicador fix del número guanyador.
        const indicador = s.add.triangle(0, -RADI_RODA, 0, 0, 12, 0, 6, 14, 0xf6dc8b).setStrokeStyle(1, 0xd4a537);

        // Creem el cercle per mostrar l'efecte del resultat.
        const efecte = s.add.circle(0, 0, RADI_RODA + 3);
        efecte.setStrokeStyle(4, 0xd4a537);
        efecte.setAlpha(0);

        const grup = s.add.container(x, y, [roda, indicador, efecte]);

        grup.setDepth(1);
        // Ajustem l'escala segons la mida de la taula perquè no quedi massa gran
        grup.setScale(0.4);

        const taula = { grup, roda, indicador, efecte, girant: false, ultimaRonda: null };

        this.taules.set(nom, taula);

        return taula;
    }

    // Carreguem les taules de ruleta definides al mapa de Tiled
    carregar(map) {
        const s = this.scene;

        map.getObjectLayer('interactives')?.objects.forEach((obj) => {
            const props = s.obtenirPropietats(obj);

            if (props.tipus === 'roulette') {
                if (obj.name === 'roulette_02') {
                    this.crear(obj.name, obj.x - 39, obj.y - 59);
                } else {
                    this.crear(obj.name, obj.x - 37, obj.y - 62);
                }
            }
        });
    }

    // Iniciem el gir de la roda.
    girar(nom) {
        const s = this.scene;
        const taula = this.taules.get(nom);

        if (!taula || taula.girant) return;

        s.tweens.killTweensOf(taula.roda);
        taula.girant = true;
        s.sound.play('ruleta', { volume: 0.5 });

        s.tweens.add({
            targets: taula.roda,
            angle: '+=360',
            duration: 1000,
            ease: 'Linear',
            repeat: -1
        });
    }

    // Aturem l'animació de la roda
    aturar(nom, numero = null) {
        const taula = this.taules.get(nom);

        if (!taula) return;

        if (taula.girant) {
            this.scene.sound.stopByKey('ruleta');
        }

        this.scene.tweens.killTweensOf(taula.roda);
        taula.girant = false;

        if (numero !== null) {
            const angle = this.calcularAngle(numero);

            if (angle !== null) {
                taula.roda.setAngle(angle);
            }
        }
    }

    // Calculem l'angle necessari per mostrar el numero guanyador
    calcularAngle(numero) {
        const index = NUMEROS_RODA.indexOf(numero);

        if (index === -1) return null;

        return -index * ANGLE_CASELLA;
    }

    // Actualitzem la ruleta segons l'estat de la ronda.
    actualitzar(estat) {
        for (const nom of this.taules.keys()) {
            if (estat?.mesaId !== nom) {
                this.aturar(nom);
                continue;
            }

            if (estat.fase === 'girant') {
                this.girar(nom);
            } else if (estat.fase === 'resultat') {
                this.aturar(nom, estat.resultat?.numero);
            } else {
                this.aturar(nom);
            }
        }
    }

    // Mostrem l'efecte visual del resultat
    mostrarEfecte(nom, color) {
        const s = this.scene;
        const taula = this.taules.get(nom);

        if (!taula) return;

        s.tweens.killTweensOf(taula.efecte);

        taula.efecte.setStrokeStyle(4, color);
        taula.efecte.setAlpha(1);

        s.tweens.add({
            targets: taula.efecte,
            alpha: 0,
            duration: 350,
            ease: 'Linear'
        });
    }

    // Mostrem l'efecte segons el resultat personal
    mostrarResultat(dades) {
        const taula = this.taules.get(dades.mesaId);

        if (!taula || taula.ultimaRonda === dades.ronda) return;

        taula.ultimaRonda = dades.ronda;

        // Aturem el so de la ruleta
        this.scene.sound.stopByKey('ruleta');

        // Reproduïm el so segons el resultat
        if (dades.premio > 0) {
            this.scene.sound.play('premi', { volume: 0.5 });
        } else {
            this.scene.sound.play('perdua', { volume: 0.5 });
        }

        const color = dades.premio > 0 ? 0xd4a537 : 0xd64a4a;

        this.mostrarEfecte(dades.mesaId, color);
    }

    // Eliminem les animacions les rodes i el listener
    destroy() {
        const s = this.scene;

        eventBus.off('ruleta:estat', this.rebreEstat);
        eventBus.off('ruleta:resultatPersonal', this.rebreResultat);

        for (const taula of this.taules.values()) {
            s.tweens.killTweensOf(taula.roda);
            s.tweens.killTweensOf(taula.efecte);

            taula.grup.destroy();
        }

        this.taules.clear();
    }
}

const NUMEROS_RODA = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34,
    6, 27, 13, 36, 11, 30, 8, 23, 10, 5,
    24, 16, 33, 1, 20, 14, 31, 9, 22, 18,
    29, 7, 28, 12, 35, 3, 26
];

const ANGLE_CASELLA = 360 / NUMEROS_RODA.length;

const COLORS_RODA = {
    verd: 0x19844c,
    vermell: 0xb82e36,
    negre: 0x202125
};

const RADI_RODA = 60;