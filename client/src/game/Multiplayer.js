import { eventBus } from '../services/eventBus.js';
import Phaser from 'phaser';

export class Multiplayer {

    constructor(scene) {
        this.scene = scene;
        this.remots = new Map();
        this.ultimaPosicio = '';

        this.rebreJugadors = (tots) => this.sincronitzar(tots);

        eventBus.on('xarxa:jugadors', this.rebreJugadors);
    }

    // Creem l'avatar del jugador remot
    crear(u) {
        const s = this.scene;

        const sprite = s.add.sprite(0, 0, 'jugador', 32);

        const nom = s.add.text(0, -30, u.nombre, {
            fontSize: '13px',
            color: '#ffffff',
            backgroundColor: '#0f172a88'
        }).setOrigin(0.5);

        // Creem els indicadors de la videotrucada.
        const icones = s.add.text(0, -48, '', {
            fontSize: '11px',
            backgroundColor: '#0f172a88'
        }).setOrigin(0.5);

        icones.setVisible(false);

        const grup = s.add.container(u.x, u.y, [sprite, nom, icones]).setDepth(22);

        const c = { grup, sprite, nom, icones, dades: {} };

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
            c.sprite.setTint(Number(u.color.replace('#', '0x')));
            this.actualitzarIcones(c, u);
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

            // Animem el jugador segons la seva direcció
            if (u.movent) {
                c.sprite.anims.play(`caminar-${u.direccio}`, true);
            } else {
                c.sprite.anims.stop();
                c.sprite.setFrame(s.frameQuiets[u.direccio]);
            }
        }
    }

    // Actualitzem els indicadors de la videotrucada.
    actualitzarIcones(c, u) {
        const icones = [];

        if (u.enLlamada) {
            icones.push('📞');

            if (!u.microActivo) {
                icones.push('🎙️❌');
            }

            if (!u.camaraActiva) {
                icones.push('📷❌');
            }
        }

        c.icones.setText(icones.join(''));
        c.icones.setVisible(icones.length > 0);
    }

    // Detectem els canvis del jugador local
    actualitzar() {
        this.actualitzarEspai();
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

    // Comprovem i ressaltem els jugadors propers.
    actualitzarEspai() {
        const s = this.scene;
        const j = s.jugador;

        for (const c of this.remots.values()) {
            const distancia = Phaser.Math.Distance.Between(
                j.x, j.y, c.grup.x, c.grup.y
            );

            if (distancia <= s.areaProximitat.radius) {
                c.nom.setColor('#00ff00');
            } else {
                c.nom.setColor('#ffffff');
            }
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