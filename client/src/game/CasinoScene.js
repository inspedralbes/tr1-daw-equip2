import Phaser from 'phaser';
import { eventBus } from '../services/eventBus.js';
import { Multiplayer } from './Multiplayer.js';
import {
    carregarPersonatges, crearAnimacionsPersonatges, clauAvatar,
    animacioCaminar, fotogramaQuiet, colorPhaser, PEUS_Y, NOM_Y, ICONES_Y
} from './personatges.js';

// Píxels de mapa que es veuen d'alt, sigui quina sigui la mida de la pantalla
// (abans el canvas era fix de 800x600)
const ALCADA_VISIBLE = 600;

const RADI_PROXIMITAT = 130;

export class CasinoScene extends Phaser.Scene {

    constructor() {super('CasinoScene');
    }
    preload() {
        this.load.image('tiles_casino', '/assets/tilesets/casino_tiles.png');
        this.load.tilemapTiledJSON('mapa_casino', '/assets/maps/casino.json');

        // Carreguem els personatges (un per avatar)
        carregarPersonatges(this);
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
            const etiqueta = this.add.text(cx, obj.y + 10, props.nomSala,
                { fontSize: '16px', fontFamily: 'sans-serif', color: '#ffffff', backgroundColor: '#0f172a88' }).setOrigin(0.5);

            etiqueta.setDepth(21);
            etiqueta.setVisible(false);
            // Mostrem l'ocupació de la zona.
            const ocupacio = this.add.text(cx, obj.y + 30, `0/${props.capacitat}`,
                { fontSize: '13px', fontFamily: 'sans-serif', color: '#ffffff', backgroundColor: '#0f172a88' }).setOrigin(0.5);

            ocupacio.setDepth(21);

            this.zones[obj.name] = {
                rectangle: rectangle,
                etiqueta: etiqueta,
                ocupacio: ocupacio,
                nom: props.nomSala,
                capacitat: props.capacitat
            };
        });

        // Busquem el punt d'aparició del jugador
        const spawn = map.getObjectLayer('spawn').objects.find(
            (obj) => obj.name === 'playerSpawn'
        );

        // Creem el jugador al punt d'aparició. Fins que arriba el perfil (perfil:local)
        // porta el primer personatge; després, el del seu avatar.
        this.direccio = 'avall';
        this.avatar = clauAvatar(this, null);
        this.jugador = this.physics.add.sprite(spawn.x, spawn.y, this.avatar, fotogramaQuiet(this.direccio));

        // El cos físic només als peus: el cap pot passar per davant de les parets,
        // com als jocs de vista de dalt (el fotograma fa 64x64)
        this.jugador.body.setSize(22, 14).setOffset(21, 48);

        // Anell del color del jugador als peus (abans es tenyia tot el personatge)
        this.anell = this.add.ellipse(spawn.x, spawn.y + PEUS_Y, 30, 10, 0xffffff, 0.55);

        // Creem l'etiqueta amb el nom del jugador
        this.etiqueta = this.add.text(this.jugador.x, this.jugador.y + NOM_Y, 'Jugador',
            { fontSize: '13px', fontFamily: 'sans-serif', color: '#ffffff', backgroundColor: '#0f172a88' }).setOrigin(0.5);


        // Creem un grup de cossos estatics per a les col·lisions
        this.obstacles = this.physics.add.staticGroup();

        // Creem els indicadors de la videotrucada del jugador local.
        this.icones = this.add.text(this.jugador.x, this.jugador.y + ICONES_Y, '', {
            fontSize: '11px',
            backgroundColor: '#0f172a88'
        }).setOrigin(0.5);

        this.icones.setDepth(22);
        this.icones.setVisible(false);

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

        // Limitem la camera a les dimensions del mapa
        this.cameras.main.setBounds(
            0, 0, map.widthInPixels, map.heightInPixels
        );

        // Fem que la càmera segueixi el jugador
        this.cameras.main.startFollow(this.jugador);

        // Pantalla gran: el canvas canvia de mida (Scale.RESIZE), així que la càmera
        // es recalcula cada cop. margeDret = px de pantalla que tapa el xat translúcid i
        // margeBaix = els que tapa la taula de blackjack (ho envia CasinoView).
        // Es veuen uns ALCADA_VISIBLE px de mapa d'alt i mai més que el mapa sencer
        // a la part lliure (si no, sortiria el fons del costat).
        this.margeDret = 0;
        this.margeBaix = 0;
        this.ajustarCamara = () => {
            const { width, height } = this.scale.gameSize;
            const lliure = Math.max(1, width - this.margeDret);
            const zoom = Math.max(
                height / ALCADA_VISIBLE,
                lliure / map.widthInPixels,
                height / map.heightInPixels
            );
            const tapat = this.margeDret / zoom; // el mateix, en px de mapa
            const tapatBaix = this.margeBaix / zoom;
            const camara = this.cameras.main;

            camara.setZoom(zoom);
            // la càmera pot passar del mapa per la dreta i per baix el que tapen el xat
            // i la taula, així les vores del mapa no queden mai amagades a sota
            camara.setBounds(0, 0, map.widthInPixels + tapat, map.heightInPixels + tapatBaix);
            // i el jugador queda al mig de la part lliure
            camara.followOffset.x = -tapat / 2;
            // en vertical amb una animació curta: la taula s'obre en entrar a la zona
            // i la càmera no ha de fer un salt
            this.tweens.killTweensOf(camara.followOffset);
            this.tweens.add({
                targets: camara.followOffset,
                y: -tapatBaix / 2,
                duration: 350,
                ease: 'Sine.easeOut'
            });
        };
        this.ajustarCamara();
        this.scale.on('resize', this.ajustarCamara);

        this.rebreMargeDret = (px) => {
            this.margeDret = Math.max(0, Number(px) || 0);
            this.ajustarCamara();
        };
        eventBus.on('joc:marge-dret', this.rebreMargeDret);

        this.rebreMargeBaix = (px) => {
            this.margeBaix = Math.max(0, Number(px) || 0);
            this.ajustarCamara();
        };
        eventBus.on('joc:marge-baix', this.rebreMargeBaix);

        // Configurem els controls del teclat
        this.cursors = this.input.keyboard.createCursorKeys();
        this.teclesWASD = this.input.keyboard.addKeys('W,A,S,D');
        // Tecla per jugar Escurabutxaques
        this.teclaE = this.input.keyboard.addKey('E');


        // Creem les animacions de caminar de tots els personatges
        crearAnimacionsPersonatges(this);

        // Escoltem els canvis del perfil del jugador: nom, color (l'anell) i avatar (el personatge)
        this.rebrePerfil = ({ nom, color, avatar }) => {
            this.etiqueta.setText(nom);
            this.anell.setFillStyle(colorPhaser(color), 0.55);
            this.avatar = clauAvatar(this, avatar);
            this.jugador.setTexture(this.avatar, fotogramaQuiet(this.direccio));
        };

        eventBus.on('perfil:local', this.rebrePerfil);

        // Escoltem els canvis de la videotrucada local.
        this.rebreEstatTrucada = (estat) => {
            this.actualitzarIcones(estat);
        };

        eventBus.on('trucada:local', this.rebreEstatTrucada);

        // Inicialitzem el multijugador
        this.multijugador = new Multiplayer(this);

        this.events.once('shutdown', () => {
            this.multijugador.destroy();
            eventBus.off('trucada:local', this.rebreEstatTrucada);
        });

        this.events.once('destroy', () => {
            this.multijugador.destroy();
            eventBus.off('trucada:local', this.rebreEstatTrucada);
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

        // Mentre s'escriu al xat (JAN-07), el teclat és per al camp de text, no per moure's.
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

        // Creem el text d'interacció
        this.textInteraccio = this.add.text(0, 0, 'Prem E',
            { fontSize: '13px', fontFamily: 'sans-serif', color: '#ffffff', backgroundColor: '#0f172a88' }).setOrigin(0.5);

        this.textInteraccio.setVisible(false);

        // Escoltem els canvis dels controls del jugador
        this.rebreControls = (estat) => {
            this.bloquejarControls(estat);
        };

        eventBus.on('controls:bloquejar', this.rebreControls);

        eventBus.emit('preparat');

        // Eliminem els listeners quan es destrueix l'escena.
        this.events.once('shutdown', () => {
            this.scale.off('resize', this.ajustarCamara);
            eventBus.off('joc:marge-dret', this.rebreMargeDret);
            eventBus.off('joc:marge-baix', this.rebreMargeBaix);
            eventBus.off('perfil:local', this.rebrePerfil);
            eventBus.off('zona:actual', this.rebreZona);
            eventBus.off('zones:ocupacio', this.rebreOcupacio);
            eventBus.off('teclat:bloquejar', this.bloquejarTeclat);
            eventBus.off('jugador:corregir-posicio', this.rebreCorreccio);
            eventBus.off('controls:bloquejar', this.rebreControls);
        });

        this.events.once('destroy', () => {
            this.scale.off('resize', this.ajustarCamara);
            eventBus.off('joc:marge-dret', this.rebreMargeDret);
            eventBus.off('joc:marge-baix', this.rebreMargeBaix);
            eventBus.off('perfil:local', this.rebrePerfil);
            eventBus.off('zona:actual', this.rebreZona);
            eventBus.off('zones:ocupacio', this.rebreOcupacio);
            eventBus.off('teclat:bloquejar', this.bloquejarTeclat);
            eventBus.off('jugador:corregir-posicio', this.rebreCorreccio);
            eventBus.off('controls:bloquejar', this.rebreControls);
        });

        // Creem l'àrea de proximitat del jugador.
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

    }
    //Obtenim les propietats dels objectes de Tiled
    obtenirPropietats(obj) {
        const resultat = {};
        (obj.properties || []).forEach((p) => {resultat[p.name] = p.value;
        });
        return resultat;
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
                zona.ocupacio.setText(`${quantitat}/${zona.capacitat} - Plena`);
                zona.ocupacio.setColor('#ff0000');
            } else {
                zona.ocupacio.setColor('#ffffff');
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
            this.jugador.setFrame(fotogramaQuiet(this.direccio));
        }
    }

    // Actualitzem els indicadors de la videotrucada local.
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

            // Reproduïm l'animació del seu personatge segons la direcció
            this.jugador.anims.play(animacioCaminar(this.avatar, this.direccio), true);
        } else {
            // Aturem l'animació i mantenim l'última direcció
            this.jugador.anims.stop();
            this.jugador.setFrame(fotogramaQuiet(this.direccio));
        }
        // L'etiqueta i l'anell de color segueixen el jugador
        this.etiqueta.setPosition(this.jugador.x, this.jugador.y + NOM_Y);
        this.anell.setPosition(this.jugador.x, this.jugador.y + PEUS_Y);

        this.multijugador.actualitzar();

        this.comprovarProximitat();

        // Actualitzem la posició de l'àrea de proximitat.
        this.areaProximitat.setPosition(this.jugador.x, this.jugador.y);

        // Actualitzem la posició dels indicadors.
        this.icones.setPosition(this.jugador.x, this.jugador.y + ICONES_Y);

    }
}