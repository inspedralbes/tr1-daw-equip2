import Phaser from 'phaser';
import { eventBus } from '../services/eventBus.js';
import { Multiplayer } from './Multiplayer.js';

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

        // Llegim les màquines escurabutxaques del mapa
        this.maquines = [];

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
        });
        console.log(this.maquines);

        // Limitem la camera a les dimensions del mapa
        this.cameras.main.setBounds(
            0, 0, map.widthInPixels, map.heightInPixels
        );

        // Fem que la càmera segueixi el jugador
        this.cameras.main.startFollow(this.jugador);

        // Configurem els controls del teclat
        this.cursors = this.input.keyboard.createCursorKeys();
        this.teclesWASD = this.input.keyboard.addKeys('W,A,S,D');
        // Tecla per jugar Escurabutxaques 
        this.teclaE = this.input.keyboard.addKey('E');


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

        // Inicialitzem el multijugador
        this.multijugador = new Multiplayer(this);

        this.events.once('shutdown', () => {
            this.multijugador.destroy();
        });

        this.events.once('destroy', () => {
            this.multijugador.destroy();
        });

        eventBus.emit('preparat');

        // Eliminem el listener quan es destrueix l'escena
        this.events.once('shutdown', () => {
            eventBus.off('perfil:local', this.rebrePerfil);
            eventBus.off('controls:bloquejar', this.rebreControls);

        });
        this.events.once('destroy', () => {
            eventBus.off('perfil:local', this.rebrePerfil);
            eventBus.off('controls:bloquejar', this.rebreControls);
        });

        // Creem el text d'interacció
        this.textInteraccio = this.add.text(0, 0, 'Prem E',
            { fontSize: '13px', fontFamily: 'sans-serif', color: '#ffffff', backgroundColor: '#0f172a88' }).setOrigin(0.5);

        this.textInteraccio.setVisible(false);

        // Escoltem els canvis dels controls del jugador
        this.rebreControls = (estat) => {
            this.bloquejarControls(estat);
        };

eventBus.on('controls:bloquejar', this.rebreControls);
    }
    //Obtenim les propietats dels objectes de Tiled
    obtenirPropietats(obj) {
        const resultat = {};
        (obj.properties || []).forEach((p) => {resultat[p.name] = p.value;
        });
        return resultat;
    }

    //Creem les animacions en les quatre direccions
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
    // Comprovem si el jugador està a prop d'una màquina
    comprovarProximitat() {
        this.textInteraccio.setVisible(false);

        for (const maquina of this.maquines) {
            const distancia = Phaser.Math.Distance.Between(
                this.jugador.x, this.jugador.y, maquina.x, maquina.y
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

    // Activem o desactivem els controls del jugador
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

        this.multijugador.actualitzar();

        this.comprovarProximitat();

        
    }
}