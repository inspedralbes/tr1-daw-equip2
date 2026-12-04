import Phaser from 'phaser';
import { eventBus } from '../services/eventBus.js';
import { enviarPosicion } from '../services/socket.js';

export class CasinoScene extends Phaser.Scene {

    constructor() {super('CasinoScene');
    }
    preload() {
        this.load.image('tiles_casino', '/assets/tilesets/casino_tiles.png');
        this.load.tilemapTiledJSON('mapa_casino', '/assets/maps/casino.json');

        // Carreguem el spritesheet del jugador
        this.load.spritesheet('jugador', '/assets/sprites/npc01_spritesheet.png', {
        frameWidth: 30,
        frameHeight: 48
        });
    }
    create() {
        const map = this.make.tilemap({ key: 'mapa_casino' });
        const tileset = map.addTilesetImage('casino_lujo', 'tiles_casino');

        map.createLayer('floor', tileset, 0, 0);
        map.createLayer('walls', tileset, 0, 0);
        map.createLayer('furniture', tileset, 0, 0);
        map.createLayer('decorations', tileset, 0, 0);

        // Busquem el punt d'aparició del jugador
        const spawn = map.getObjectLayer('spawn').objects.find(
            (obj) => obj.name === 'playerSpawn'
        );

        // Creem el jugador al punt d'aparició
        this.jugador = this.physics.add.sprite(spawn.x, spawn.y, 'jugador', 16);

        this.jugadorsRemots = new Map();
        this.tiempoEnvioMovimiento = 0;

        // Ajustem la mida del jugador al mapa
        this.jugador.setScale(1);

        // Creem l'etiqueta amb el nom del jugador
        this.etiqueta = this.add.text(this.jugador.x, this.jugador.y - 30, 'Jugador',
            { fontSize: '13px', fontFamily: 'sans-serif', color: '#ffffff', backgroundColor: '#0f172a88' }).setOrigin(0.5);


        // Creem un grup de cossos estatics per a les col·lisions
        this.obstacles = this.physics.add.staticGroup();

        // Llegim els objectes de la capa de col·lisions
        const capaCollisions = map.getObjectLayer('collisions');

        // Creem un cos físic per a cada obstacle
        capaCollisions.objects.forEach((obj) => {
            const rectangle = this.add.rectangle(
                obj.x + obj.width / 2,
                obj.y + obj.height / 2,
                obj.width,
                obj.height
            );

            this.obstacles.add(rectangle);
        });

        // Activem les col·lisions entre el jugador i els obstacles
        this.physics.add.collider(this.jugador, this.obstacles);

        // Limitem la camera a les dimensions del mapa
        this.cameras.main.setBounds(
            0, 0, map.widthInPixels, map.heightInPixels
        );

        // Fem que la càmera segueixi el jugador
        this.cameras.main.startFollow(this.jugador);

        // Configurem els controls del teclat
        this.cursors = this.input.keyboard.createCursorKeys();
        this.teclesWASD = this.input.keyboard.addKeys('W,A,S,D');

        // Creem les animacions del jugador

        this.crearAnimacions();

        // Fotograma del jugador quan està quiet
        this.direccio = 'avall';
        this.frameQuiets = { avall: 32, esquerra: 40, amunt: 44, dreta: 36 };


        // Escoltem els canvis del perfil del jugador
        this.rebrePerfil = ({ nom, color }) => {
            this.etiqueta.setText(nom);
            this.jugador.setTint(Number(color.replace('#', '0x')));

};

eventBus.on('perfil:local', this.rebrePerfil);

// Escoltem les actualitzacions dels altres jugadors.
this.rebreJugadors = (jugadors) => {
    this.actualitzarJugadorsRemots(jugadors);
};

eventBus.on('jugadores:actualizados', this.rebreJugadors);

// Mentre s'escriu al xat (JAN-07), el teclat és per al camp de text, no per moure's.
this.bloquejarTeclat = (bloquejar) => {
    this.input.keyboard.enabled = !bloquejar;
    if (bloquejar) {
        this.input.keyboard.disableGlobalCapture(); // deixa passar W, A, S, D, fletxes i espai
        this.input.keyboard.resetKeys(); // que cap tecla es quedi "premuda"
    } else {
        this.input.keyboard.enableGlobalCapture();
    }
};
eventBus.on('teclat:bloquejar', this.bloquejarTeclat);

eventBus.emit('preparat');

// Eliminem el listener quan es destrueix l'escena
this.events.once('shutdown', () => {
    eventBus.off('perfil:local', this.rebrePerfil);
    eventBus.off('jugadores:actualizados', this.rebreJugadors);
    eventBus.off('teclat:bloquejar', this.bloquejarTeclat);
});
this.events.once('destroy', () => {
    eventBus.off('perfil:local', this.rebrePerfil);
    eventBus.off('jugadores:actualizados', this.rebreJugadors);
    eventBus.off('teclat:bloquejar', this.bloquejarTeclat);
});



    }
    // Creem les animacions en les quatre direccions
    crearAnimacions() {
    const dirs = [
        { clau: 'caminar-avall', start: 16, end: 23 },
        { clau: 'caminar-esquerra', start: 8, end: 15 },
        { clau: 'caminar-amunt', start: 24, end: 31 },
        { clau: 'caminar-dreta', start: 0, end: 7 }
    ];

        // Recorrem les direccions i creem les animacions
        dirs.forEach((d) => {
            this.anims.create({
                key: d.clau,
                frames: this.anims.generateFrameNumbers('jugador', { start: d.start, end: d.end }),
                frameRate: 8, repeat: -1
            });
        });
    }
    // Actualitzem els sprites dels altres jugadors.
actualitzarJugadorsRemots(jugadors) {

    const idsActuals = [];

    jugadors.forEach((jugador) => {

        idsActuals.push(jugador.id);

        let jugadorRemot = this.jugadorsRemots.get(jugador.id);

        // Si encara no existeix, creem el seu sprite i etiqueta.
        if (!jugadorRemot) {

            const sprite = this.add.sprite(
                jugador.x,
                jugador.y,
                'jugador',
                16
            );

            sprite.setScale(1);

            const etiqueta = this.add.text(
                jugador.x,
                jugador.y - 30,
                jugador.nombre,
                {
                    fontSize: '13px',
                    fontFamily: 'sans-serif',
                    color: '#ffffff',
                    backgroundColor: '#0f172a88'
                }
            ).setOrigin(0.5);

            jugadorRemot = { sprite, etiqueta };

            this.jugadorsRemots.set(jugador.id, jugadorRemot);
        }

        // Actualitzem la seva posició.
        jugadorRemot.sprite.setPosition(jugador.x, jugador.y);
        jugadorRemot.etiqueta.setPosition(jugador.x, jugador.y - 30);
    });

    // Eliminem els jugadors que ja no estan al casino.
    this.jugadorsRemots.forEach((jugador, id) => {

        if (!idsActuals.includes(id)) {
            jugador.sprite.destroy();
            jugador.etiqueta.destroy();

            this.jugadorsRemots.delete(id);
        }
    });
}

    update(time, delta) {
        // Comprovem que el jugador existeix
        if (!this.jugador) return;

        // Inicialitzem les variables de moviment
        let vx = 0, vy = 0;

        // Moviment horitzontal
        if (this.cursors.left.isDown || this.teclesWASD.A.isDown) vx = -1;
        if (this.cursors.right.isDown || this.teclesWASD.D.isDown) vx = 1;

        // Moviment vertical
        if (this.cursors.up.isDown || this.teclesWASD.W.isDown) vy = -1;
        if (this.cursors.down.isDown || this.teclesWASD.S.isDown) vy = 1;

        // Normalitzem la velocitat en diagonal
        const vel = new Phaser.Math.Vector2(vx, vy).normalize().scale(160);

        // Apliquem la velocitat al jugador
        this.jugador.setVelocity(vel.x, vel.y);

        // Enviem la posició al servidor cada 100 ms mentre ens movem.
        if (vx !== 0 || vy !== 0) {

            this.tiempoEnvioMovimiento += delta;

            if (this.tiempoEnvioMovimiento >= 100) {
                enviarPosicion(this.jugador.x, this.jugador.y);
                this.tiempoEnvioMovimiento = 0;
            }

        } else {
            this.tiempoEnvioMovimiento = 0;
        }

        // Comprovem si el jugador està en moviment
        if (vx !== 0 || vy !== 0) {
            // Determinem la direcció del jugador
            if (Math.abs(vx) > Math.abs(vy)) this.direccio = vx < 0 ? 'esquerra' : 'dreta';
            else this.direccio = vy < 0 ? 'amunt' : 'avall';

            // Reproduïm l'animació segons la direcció
            this.jugador.anims.play(`caminar-${this.direccio}`, true);
        } else {
            // Aturem l'animació i mantenim l'última direcció
            this.jugador.anims.stop();
            this.jugador.setFrame(this.frameQuiets[this.direccio]);


        }
        // Actualitzem la posició de l'etiqueta del jugador
        this.etiqueta.setPosition(this.jugador.x, this.jugador.y - 30);
    }
}