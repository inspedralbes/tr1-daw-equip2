import Phaser from 'phaser';
import { eventBus } from '../services/eventBus.js';
import { Multiplayer } from './Multiplayer.js';

export class CasinoScene extends Phaser.Scene {

    constructor() {
        super('CasinoScene');
    }

    preload() {
        this.load.image('tiles_casino', '/assets/tilesets/casino_tiles.png');
        this.load.tilemapTiledJSON('mapa_casino', '/assets/maps/casino.json');

        // Carreguem el spritesheet del jugador.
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

        // Llegim les zones del mapa.
        this.zones = {};

        const capaZones = map.getObjectLayer('zones');

        capaZones?.objects.forEach((obj) => {
            const props = this.obtenirPropietats(obj);

            const cx = obj.x + (obj.width || 0) / 2;
            const cy = obj.y + (obj.height || 0) / 2;

            // Creem el ressaltat de la zona.
            const rectangle = this.add.rectangle(
                cx, cy, obj.width, obj.height, 0xffff00, 0.15
            );

            rectangle.setStrokeStyle(2, 0xffff00);
            rectangle.setVisible(false);

            // Creem l'etiqueta amb el nom de la zona.
            const etiqueta = this.add.text(
                cx,
                obj.y + 10,
                props.nomSala,
                {
                    fontSize: '16px',
                    fontFamily: 'sans-serif',
                    color: '#ffffff',
                    backgroundColor: '#0f172a88'
                }
            ).setOrigin(0.5);

            etiqueta.setDepth(21);
            etiqueta.setVisible(false);

            // Mostrem l'ocupació de la zona.
            const ocupacio = this.add.text(
                cx,
                obj.y + 30,
                `0/${props.capacitat}`,
                {
                    fontSize: '13px',
                    fontFamily: 'sans-serif',
                    color: '#ffffff',
                    backgroundColor: '#0f172a88'
                }
            ).setOrigin(0.5);

            ocupacio.setDepth(21);

            this.zones[obj.name] = {
                rectangle: rectangle,
                etiqueta: etiqueta,
                ocupacio: ocupacio,
                nom: props.nomSala,
                capacitat: props.capacitat
            };
        });

        // Busquem el punt d'aparició del jugador.
        const spawn = map.getObjectLayer('spawn').objects.find(
            (obj) => obj.name === 'playerSpawn'
        );

        // Creem el jugador al punt d'aparició.
        this.jugador = this.physics.add.sprite(spawn.x, spawn.y, 'jugador', 16);

        // Ajustem la mida del jugador al mapa.
        this.jugador.setScale(1);

        // Creem l'etiqueta amb el nom del jugador.
        this.etiqueta = this.add.text(
            this.jugador.x,
            this.jugador.y - 30,
            'Jugador',
            {
                fontSize: '13px',
                fontFamily: 'sans-serif',
                color: '#ffffff',
                backgroundColor: '#0f172a88'
            }
        ).setOrigin(0.5);

        // Creem un grup de cossos estàtics per a les col·lisions.
        this.obstacles = this.physics.add.staticGroup();

        // Llegim els objectes de la capa de col·lisions.
        const capaCollisions = map.getObjectLayer('collisions');

        capaCollisions.objects.forEach((obj) => {
            const rectangle = this.add.rectangle(
                obj.x + obj.width / 2,
                obj.y + obj.height / 2,
                obj.width,
                obj.height
            );

            this.obstacles.add(rectangle);
        });

        // Activem les col·lisions entre el jugador i els obstacles.
        this.physics.add.collider(this.jugador, this.obstacles);

        // Llegim les màquines i les taules de ruleta del mapa.
        this.maquines = [];
        this.mesesRuleta = [];

        const capaInteractius = map.getObjectLayer('interactives');

        capaInteractius.objects.forEach((obj) => {
            const props = this.obtenirPropietats(obj);

            // Guardem les màquines escurabutxaques.
            if (props.tipus === 'slot') {
                this.maquines.push({
                    nom: obj.name,
                    x: obj.x,
                    y: obj.y
                });
            }

            // Guardem les dues taules de ruleta.
            if (props.tipus === 'roulette') {
                this.mesesRuleta.push({
                    nom: obj.name,
                    x: obj.x,
                    y: obj.y
                });
            }
        });

        // Limitem la càmera a les dimensions del mapa.
        this.cameras.main.setBounds(
            0, 0, map.widthInPixels, map.heightInPixels
        );

        // Fem que la càmera segueixi el jugador.
        this.cameras.main.startFollow(this.jugador);

        // Configurem els controls del teclat.
        this.cursors = this.input.keyboard.createCursorKeys();
        this.teclesWASD = this.input.keyboard.addKeys('W,A,S,D');

        // Tecla per interactuar amb les màquines i la ruleta.
        this.teclaE = this.input.keyboard.addKey('E');

        // Creem les animacions del jugador.
        this.crearAnimacions();

        // Fotograma del jugador quan està quiet.
        this.direccio = 'avall';
        this.frameQuiets = {
            avall: 32,
            esquerra: 40,
            amunt: 44,
            dreta: 36
        };

        // Escoltem els canvis del perfil del jugador.
        this.rebrePerfil = ({ nom, color }) => {
            this.etiqueta.setText(nom);
            this.jugador.setTint(Number(color.replace('#', '0x')));
        };

        eventBus.on('perfil:local', this.rebrePerfil);

        // Inicialitzem el multijugador.
        this.multijugador = new Multiplayer(this);

        this.events.once('shutdown', () => {
            this.multijugador.destroy();
        });

        this.events.once('destroy', () => {
            this.multijugador.destroy();
        });

        // Escoltem els canvis d'ocupació de les zones.
        this.rebreOcupacio = (tots) => {
            this.actualitzarOcupacio(tots);
        };

        eventBus.on('zones:ocupacio', this.rebreOcupacio);

        // Escoltem els canvis de zona del jugador.
        this.rebreZona = (nomZona) => {
            this.actualitzarZona(nomZona);
        };

        eventBus.on('zona:actual', this.rebreZona);

        // Recuperem la posició vàlida del jugador.
        this.rebreCorreccio = (posicio) => {
            this.jugador.body.reset(posicio.x, posicio.y);
            this.jugador.setVelocity(0, 0);
        };

        eventBus.on('jugador:corregir-posicio', this.rebreCorreccio);

        // Mentre s'escriu al xat, el teclat no s'utilitza per moure's.
        this.bloquejarTeclat = (bloquejar) => {
            this.input.keyboard.enabled = !bloquejar;

            if (bloquejar) {
                this.input.keyboard.disableGlobalCapture();
                this.input.keyboard.resetKeys();
            } else {
                this.input.keyboard.enableGlobalCapture();
            }
        };

        eventBus.on('teclat:bloquejar', this.bloquejarTeclat);

        // Creem el text d'interacció.
        this.textInteraccio = this.add.text(
            0,
            0,
            'Prem E',
            {
                fontSize: '13px',
                fontFamily: 'sans-serif',
                color: '#ffffff',
                backgroundColor: '#0f172a88'
            }
        ).setOrigin(0.5);

        this.textInteraccio.setVisible(false);

        // Escoltem els canvis dels controls del jugador.
        this.rebreControls = (estat) => {
            this.bloquejarControls(estat);
        };

        eventBus.on('controls:bloquear', this.rebreControls);

        eventBus.emit('preparat');

        // Eliminem els listeners quan es destrueix l'escena.
        this.events.once('shutdown', () => {
            eventBus.off('perfil:local', this.rebrePerfil);
            eventBus.off('zona:actual', this.rebreZona);
            eventBus.off('zones:ocupacio', this.rebreOcupacio);
            eventBus.off('teclat:bloquejar', this.bloquejarTeclat);
            eventBus.off('jugador:corregir-posicio', this.rebreCorreccio);
            eventBus.off('controls:bloquear', this.rebreControls);
        });

        this.events.once('destroy', () => {
            eventBus.off('perfil:local', this.rebrePerfil);
            eventBus.off('zona:actual', this.rebreZona);
            eventBus.off('zones:ocupacio', this.rebreOcupacio);
            eventBus.off('teclat:bloquejar', this.bloquejarTeclat);
            eventBus.off('jugador:corregir-posicio', this.rebreCorreccio);
            eventBus.off('controls:bloquear', this.rebreControls);
        });
    }

    // Obtenim les propietats dels objectes de Tiled.
    obtenirPropietats(obj) {
        const resultat = {};

        (obj.properties || []).forEach((p) => {
            resultat[p.name] = p.value;
        });

        return resultat;
    }

    // Creem les animacions en les quatre direccions.
    crearAnimacions() {
        const dirs = [
            { clau: 'caminar-avall', start: 16, end: 23 },
            { clau: 'caminar-esquerra', start: 8, end: 15 },
            { clau: 'caminar-amunt', start: 24, end: 31 },
            { clau: 'caminar-dreta', start: 0, end: 7 }
        ];

        // Recorrem les direccions i creem les animacions.
        dirs.forEach((d) => {
            this.anims.create({
                key: d.clau,
                frames: this.anims.generateFrameNumbers('jugador', {
                    start: d.start,
                    end: d.end
                }),
                frameRate: 8,
                repeat: -1
            });
        });
    }

    // Comprovem si el jugador està a prop d'una màquina.
    comprovarProximitat() {
        this.textInteraccio.setVisible(false);

        for (const maquina of this.maquines) {
            const distancia = Phaser.Math.Distance.Between(
                this.jugador.x,
                this.jugador.y,
                maquina.x,
                maquina.y
            );

            if (distancia <= 48) {
                this.textInteraccio.setPosition(
                    maquina.x,
                    maquina.y - 30
                );

                this.textInteraccio.setVisible(true);

                if (Phaser.Input.Keyboard.JustDown(this.teclaE)) {
                    eventBus.emit('slot:obrir', maquina.nom);
                }

                break;
            }
        }
    }

    // Comprovem si el jugador està a prop d'una taula de ruleta.
    comprovarProximitatRuleta() {
        // Si hi ha una màquina a prop, prioritzem la seva interacció.
        if (this.textInteraccio.visible) return;

        for (const mesa of this.mesesRuleta) {
            const distancia = Phaser.Math.Distance.Between(
                this.jugador.x,
                this.jugador.y,
                mesa.x,
                mesa.y
            );

            if (distancia <= 48) {
                this.textInteraccio.setPosition(
                    mesa.x,
                    mesa.y - 30
                );

                this.textInteraccio.setVisible(true);

                if (Phaser.Input.Keyboard.JustDown(this.teclaE)) {
                    eventBus.emit('ruleta:abrir');
                }

                break;
            }
        }
    }

    // Ressaltem la zona on es troba el jugador.
    actualitzarZona(nomZona) {
        for (const nom of Object.keys(this.zones)) {
            const zona = this.zones[nom];
            zona.rectangle.setVisible(nom === nomZona);
            zona.etiqueta.setVisible(nom === nomZona);
        }
    }

    // Actualitzem l'ocupació de les zones.
    actualitzarOcupacio(tots) {
        for (const nom of Object.keys(this.zones)) {
            const zona = this.zones[nom];
            const quantitat = tots[nom] ?? 0;

            zona.ocupacio.setText(`${quantitat}/${zona.capacitat}`);

            if (quantitat >= zona.capacitat) {
                zona.ocupacio.setText(
                    `${quantitat}/${zona.capacitat} - Plena`
                );
                zona.ocupacio.setColor('#ff0000');
            } else {
                zona.ocupacio.setColor('#ffffff');
            }
        }
    }

    // Activem o desactivem els controls del jugador.
    bloquejarControls(bloquejat) {
        this.input.keyboard.enabled = !bloquejat;

        if (bloquejat && this.jugador) {
            this.input.keyboard.resetKeys();
            this.jugador.setVelocity(0, 0);
            this.jugador.anims.stop();
            this.jugador.setFrame(this.frameQuiets[this.direccio]);
        }
    }

    update() {
        // Comprovem que el jugador existeix.
        if (!this.jugador) return;

        // Inicialitzem les variables de moviment.
        let vx = 0;
        let vy = 0;

        // Moviment horitzontal.
        if (this.cursors.left.isDown || this.teclesWASD.A.isDown) vx = -1;
        if (this.cursors.right.isDown || this.teclesWASD.D.isDown) vx = 1;

        // Moviment vertical.
        if (this.cursors.up.isDown || this.teclesWASD.W.isDown) vy = -1;
        if (this.cursors.down.isDown || this.teclesWASD.S.isDown) vy = 1;

        // Normalitzem la velocitat en diagonal.
        const vel = new Phaser.Math.Vector2(vx, vy).normalize().scale(160);

        // Apliquem la velocitat al jugador.
        this.jugador.setVelocity(vel.x, vel.y);

        // Comprovem si el jugador està en moviment.
        if (vx !== 0 || vy !== 0) {
            // Determinem la direcció.
            if (Math.abs(vx) > Math.abs(vy)) {
                this.direccio = vx < 0 ? 'esquerra' : 'dreta';
            } else {
                this.direccio = vy < 0 ? 'amunt' : 'avall';
            }

            // Reproduïm l'animació segons la direcció.
            this.jugador.anims.play(`caminar-${this.direccio}`, true);
        } else {
            // Aturem l'animació i mantenim l'última direcció.
            this.jugador.anims.stop();
            this.jugador.setFrame(this.frameQuiets[this.direccio]);
        }

        // Actualitzem la posició de l'etiqueta del jugador.
        this.etiqueta.setPosition(
            this.jugador.x,
            this.jugador.y - 30
        );

        this.multijugador.actualitzar();

        // Comprovem les interaccions properes.
        this.comprovarProximitat();
        this.comprovarProximitatRuleta();
    }
}
