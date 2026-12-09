import Phaser from 'phaser';
import { eventBus } from '../services/eventBus.js';
import { Multiplayer } from './Multiplayer.js';

// Radio del círculo visual que indica la proximidad del jugador.
const RADI_PROXIMITAT = 130;

export class CasinoScene extends Phaser.Scene {

    constructor() {
        super('CasinoScene');
    }

    preload() {
        this.load.image('tiles_casino', '/assets/tilesets/casino_tiles.png');
        this.load.tilemapTiledJSON('mapa_casino', '/assets/maps/casino.json');

        // Cargamos los sprites del jugador.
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

        // Leemos las zonas del mapa.
        this.zones = {};

        const capaZones = map.getObjectLayer('zones');

        capaZones?.objects.forEach((obj) => {
            const props = this.obtenirPropietats(obj);

            const cx = obj.x + (obj.width || 0) / 2;
            const cy = obj.y + (obj.height || 0) / 2;

            const rectangle = this.add.rectangle(
                cx, cy, obj.width, obj.height, 0xffff00, 0.15
            );

            rectangle.setStrokeStyle(2, 0xffff00);
            rectangle.setVisible(false);

            const etiqueta = this.add.text(
                cx, obj.y + 10, props.nomSala,
                {
                    fontSize: '16px',
                    fontFamily: 'sans-serif',
                    color: '#ffffff',
                    backgroundColor: '#0f172a88'
                }
            ).setOrigin(0.5);

            etiqueta.setDepth(21);
            etiqueta.setVisible(false);

            const ocupacio = this.add.text(
                cx, obj.y + 30, `0/${props.capacitat}`,
                {
                    fontSize: '13px',
                    fontFamily: 'sans-serif',
                    color: '#ffffff',
                    backgroundColor: '#0f172a88'
                }
            ).setOrigin(0.5);

            ocupacio.setDepth(21);

            this.zones[obj.name] = {
                rectangle,
                etiqueta,
                ocupacio,
                nom: props.nomSala,
                capacitat: props.capacitat
            };
        });

        // Buscamos el punto de aparición del jugador.
        const spawn = map.getObjectLayer('spawn').objects.find(
            (obj) => obj.name === 'playerSpawn'
        );

        this.jugador = this.physics.add.sprite(spawn.x, spawn.y, 'jugador', 16);
        this.jugador.setScale(1);

        // Etiqueta con el nombre del jugador.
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

        // Indicadores de la videollamada local.
        this.icones = this.add.text(this.jugador.x, this.jugador.y - 48, '', {
            fontSize: '11px',
            backgroundColor: '#0f172a88'
        }).setOrigin(0.5);

        this.icones.setDepth(22);
        this.icones.setVisible(false);

        // Creamos los obstáculos del mapa.
        this.obstacles = this.physics.add.staticGroup();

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

        this.physics.add.collider(this.jugador, this.obstacles);

        // Leemos las máquinas y las mesas de ruleta.
        this.maquines = [];
        this.mesesRuleta = [];

        const capaInteractius = map.getObjectLayer('interactives');

        capaInteractius.objects.forEach((obj) => {
            const props = this.obtenirPropietats(obj);

            if (props.tipus === 'slot') {
                this.maquines.push({
                    nom: obj.name,
                    x: obj.x,
                    y: obj.y
                });
            }

            if (props.tipus === 'roulette') {
                this.mesesRuleta.push({
                    nom: obj.name,
                    x: obj.x,
                    y: obj.y
                });
            }
        });

        // Configuramos la cámara.
        this.cameras.main.setBounds(
            0, 0, map.widthInPixels, map.heightInPixels
        );
        this.cameras.main.startFollow(this.jugador);

        // Configuramos los controles.
        this.cursors = this.input.keyboard.createCursorKeys();
        this.teclesWASD = this.input.keyboard.addKeys('W,A,S,D');
        this.teclaE = this.input.keyboard.addKey('E');

        this.crearAnimacions();

        this.direccio = 'avall';
        this.frameQuiets = {
            avall: 32,
            esquerra: 40,
            amunt: 44,
            dreta: 36
        };

        // Recibimos los cambios del perfil.
        this.rebrePerfil = ({ nom, color }) => {
            this.etiqueta.setText(nom);
            this.jugador.setTint(Number(color.replace('#', '0x')));
        };

        eventBus.on('perfil:local', this.rebrePerfil);

        // Recibimos los cambios de la videollamada.
        this.rebreEstatTrucada = (estat) => {
            this.actualitzarIcones(estat);
        };

        eventBus.on('trucada:local', this.rebreEstatTrucada);

        // Inicializamos el multijugador.
        this.multijugador = new Multiplayer(this);

        // Recibimos los cambios de ocupación de las zonas.
        this.rebreOcupacio = (tots) => {
            this.actualitzarOcupacio(tots);
        };

        eventBus.on('zones:ocupacio', this.rebreOcupacio);

        // Recibimos los cambios de zona del jugador.
        this.rebreZona = (nomZona) => {
            this.actualitzarZona(nomZona);
        };

        eventBus.on('zona:actual', this.rebreZona);

        // Corregimos la posición si el servidor lo solicita.
        this.rebreCorreccio = (posicio) => {
            this.jugador.body.reset(posicio.x, posicio.y);
            this.jugador.setVelocity(0, 0);
        };

        eventBus.on('jugador:corregir-posicio', this.rebreCorreccio);

        // Bloqueamos el teclado mientras se escribe en el chat.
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

        // Texto que indica cuándo podemos interactuar.
        this.textInteraccio = this.add.text(
            0, 0, 'Prem E',
            {
                fontSize: '13px',
                fontFamily: 'sans-serif',
                color: '#ffffff',
                backgroundColor: '#0f172a88'
            }
        ).setOrigin(0.5);

        this.textInteraccio.setVisible(false);

        // Recibimos los bloqueos de controles de ambos componentes.
        this.rebreControls = (estat) => {
            this.bloquejarControls(estat);
        };

        eventBus.on('controls:bloquear', this.rebreControls);
        eventBus.on('controls:bloquejar', this.rebreControls);

        // Círculo visual de proximidad.
        this.areaProximitat = this.add.circle(
            this.jugador.x,
            this.jugador.y,
            RADI_PROXIMITAT,
            0x00ff00,
            0.08
        );

        this.areaProximitat.setStrokeStyle(2, 0x00ff00, 0.5);
        this.areaProximitat.setDepth(1);
        this.jugador.setDepth(2);

        eventBus.emit('preparat');

        // Eliminamos los listeners al cerrar la escena.
        const limpiarEscena = () => {
            this.multijugador.destroy();

            eventBus.off('perfil:local', this.rebrePerfil);
            eventBus.off('trucada:local', this.rebreEstatTrucada);
            eventBus.off('zona:actual', this.rebreZona);
            eventBus.off('zones:ocupacio', this.rebreOcupacio);
            eventBus.off('teclat:bloquejar', this.bloquejarTeclat);
            eventBus.off('jugador:corregir-posicio', this.rebreCorreccio);
            eventBus.off('controls:bloquear', this.rebreControls);
            eventBus.off('controls:bloquejar', this.rebreControls);
        };

        this.events.once('shutdown', limpiarEscena);
        this.events.once('destroy', limpiarEscena);
    }

    // Leemos las propiedades de los objetos de Tiled.
    obtenirPropietats(obj) {
        const resultat = {};

        (obj.properties || []).forEach((p) => {
            resultat[p.name] = p.value;
        });

        return resultat;
    }

    // Creamos las animaciones del jugador.
    crearAnimacions() {
        const dirs = [
            { clau: 'caminar-avall', start: 16, end: 23 },
            { clau: 'caminar-esquerra', start: 8, end: 15 },
            { clau: 'caminar-amunt', start: 24, end: 31 },
            { clau: 'caminar-dreta', start: 0, end: 7 }
        ];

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

    // Comprobamos si estamos cerca de una máquina.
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
                this.textInteraccio.setPosition(maquina.x, maquina.y - 30);
                this.textInteraccio.setVisible(true);

                if (Phaser.Input.Keyboard.JustDown(this.teclaE)) {
                    eventBus.emit('slot:obrir', maquina.nom);
                }

                break;
            }
        }
    }

    // Comprobamos si estamos cerca de una mesa de ruleta.
    comprovarProximitatRuleta() {
        // Si hay una máquina cerca, tiene prioridad.
        if (this.textInteraccio.visible) return;

        for (const mesa of this.mesesRuleta) {
            const distancia = Phaser.Math.Distance.Between(
                this.jugador.x,
                this.jugador.y,
                mesa.x,
                mesa.y
            );

            if (distancia <= 48) {
                this.textInteraccio.setPosition(mesa.x, mesa.y - 30);
                this.textInteraccio.setVisible(true);

                if (Phaser.Input.Keyboard.JustDown(this.teclaE)) {
                    eventBus.emit('ruleta:abrir');
                }

                break;
            }
        }
    }

    // Actualizamos las indicaciones de la videollamada.
    actualitzarIcones(u) {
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

        this.icones.setText(icones.join(' '));
        this.icones.setVisible(icones.length > 0);
    }

    // Resaltamos la zona actual del jugador.
    actualitzarZona(nomZona) {
        for (const nom of Object.keys(this.zones)) {
            const zona = this.zones[nom];
            zona.rectangle.setVisible(nom === nomZona);
            zona.etiqueta.setVisible(nom === nomZona);
        }
    }

    // Actualizamos la ocupación de las zonas.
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

    // Bloqueamos o desbloqueamos los controles del jugador.
    bloquejarControls(bloquejat) {
        this.input.keyboard.enabled = !bloquejat;

        if (bloquejat && this.jugador) {
            this.input.keyboard.resetKeys();
            this.jugador.setVelocity(0, 0);
            this.jugador.anims.stop();
            this.jugador.setFrame(this.frameQuiets[this.direccio]);
        }
    }

    // Actualizamos el movimiento del jugador.
    update() {
        if (!this.jugador) return;

        let vx = 0;
        let vy = 0;

        if (this.cursors.left.isDown || this.teclesWASD.A.isDown) vx = -1;
        if (this.cursors.right.isDown || this.teclesWASD.D.isDown) vx = 1;

        if (this.cursors.up.isDown || this.teclesWASD.W.isDown) vy = -1;
        if (this.cursors.down.isDown || this.teclesWASD.S.isDown) vy = 1;

        const vel = new Phaser.Math.Vector2(vx, vy).normalize().scale(160);
        this.jugador.setVelocity(vel.x, vel.y);

        if (vx !== 0 || vy !== 0) {
            if (Math.abs(vx) > Math.abs(vy)) {
                this.direccio = vx < 0 ? 'esquerra' : 'dreta';
            } else {
                this.direccio = vy < 0 ? 'amunt' : 'avall';
            }

            this.jugador.anims.play(`caminar-${this.direccio}`, true);
        } else {
            this.jugador.anims.stop();
            this.jugador.setFrame(this.frameQuiets[this.direccio]);
        }

        this.etiqueta.setPosition(this.jugador.x, this.jugador.y - 30);

        this.multijugador.actualitzar();

        this.comprovarProximitat();
        this.comprovarProximitatRuleta();

        this.areaProximitat.setPosition(this.jugador.x, this.jugador.y);
        this.icones.setPosition(this.jugador.x, this.jugador.y - 48);
    }
}
