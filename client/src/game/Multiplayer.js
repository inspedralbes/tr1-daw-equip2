import { eventBus } from '../services/eventBus.js';
import { clauAvatar, animacioCaminar, fotogramaQuiet, colorPhaser, PEUS_Y, NOM_Y } from './personatges.js';

export class Multiplayer {

    constructor(scene) {
        this.scene = scene;
        this.remots = new Map();
        this.ultimaPosicio = '';

        this.rebreJugadors = (tots) => this.sincronitzar(tots);

        eventBus.on('xarxa:jugadors', this.rebreJugadors);
    }

    // Creem l'avatar del jugador remot: anell de color als peus, el seu personatge i el nom
    crear(u) {
        const s = this.scene;

        const avatar = clauAvatar(s, u.avatar);

        const anell = s.add.ellipse(0, PEUS_Y, 30, 10, colorPhaser(u.color), 0.55);

        const sprite = s.add.sprite(0, 0, avatar, fotogramaQuiet('avall'));

        const nom = s.add.text(0, NOM_Y, u.nombre, {
            fontSize: '13px',
            color: '#ffffff',
            backgroundColor: '#0f172a88'
        }).setOrigin(0.5);

        const grup = s.add.container(u.x, u.y, [anell, sprite, nom]).setDepth(22);

        const c = { grup, anell, sprite, nom, avatar, dades: {} };

        this.remots.set(u.id, c);

        return c;
    }

    // Sincronitzem els jugadors remots
    sincronitzar(tots) {
        const s = this.scene;

        // Eliminem els jugadors que han marxat
        for (const [id, c] of this.remots) {
            if (tots[id]) continue;

            s.tweens.killTweensOf(c.grup);
            c.grup.destroy();
            this.remots.delete(id);
        }

        // Creem o actualitzem els jugadors
        for (const u of Object.values(tots)) {
            const c = this.remots.get(u.id) || this.crear(u);

            c.nom.setText(u.nombre);
            c.anell.setFillStyle(colorPhaser(u.color), 0.55);
            const anterior = c.dades;

            if (u.x !== anterior.x || u.y !== anterior.y) {

                s.tweens.killTweensOf(c.grup);

                s.tweens.add({
                    targets: c.grup,
                    x: u.x,
                    y: u.y,
                    duration: 120,
                    ease: 'Linear'
                });
            }

            c.dades = { ...u };

            // Animem el seu personatge segons la direcció
            if (u.movent) {
                c.sprite.anims.play(animacioCaminar(c.avatar, u.direccio), true);
            } else {
                c.sprite.anims.stop();
                c.sprite.setFrame(fotogramaQuiet(u.direccio));
            }
        }
    }


    // Detectem els canvis del jugador local
    actualitzar() {
        const s = this.scene;

        const pos = {
            x: Math.round(s.jugador.x),
            y: Math.round(s.jugador.y),
            direccio: s.direccio,
            movent: s.jugador.body.velocity.lengthSq() > 0
        };

        const signatura = JSON.stringify(pos);

        if (signatura !== this.ultimaPosicio) {
            this.ultimaPosicio = signatura;
            eventBus.emit('jugador-mogut-local', pos);
        }
    }

    // Eliminem els avatars i el listener
    destroy() {
        const s = this.scene;

        eventBus.off('xarxa:jugadors', this.rebreJugadors);

        for (const c of this.remots.values()) {
            s.tweens.killTweensOf(c.grup);
            c.grup.destroy();
        }

        this.remots.clear();
    }
}
