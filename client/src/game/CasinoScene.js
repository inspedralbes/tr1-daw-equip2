import Phaser from 'phaser';
import { eventBus } from '../services/eventBus.js';
import { Multiplayer } from './Multiplayer.js';
import {
    carregarPersonatges, crearAnimacionsPersonatges, clauAvatar,
    animacioCaminar, fotogramaQuiet, colorPhaser, PEUS_Y, NOM_Y, ICONES_Y
} from './personatges.js';
import { crearRetol, actualitzarRetol, marcarRetol, quanArribiLaLletra, RETOL_Y } from './retols.js';

// Píxels de mapa que es veuen d'alt, sigui quina sigui la mida de la pantalla
// (abans el canvas era fix de 800x600)
const ALCADA_VISIBLE = 600;

// Radio del círculo visual que indica la proximidad del jugador.
const RADI_PROXIMITAT = 130;

export class CasinoScene extends Phaser.Scene {

    constructor() {
        super('CasinoScene');
    }

    preload() {
        this.load.image('tiles_casino', '/assets/tilesets/casino_tiles.png');
        this.load.tilemapTiledJSON('mapa_casino', '/assets/maps/casino.json');

<<<<<<< HEAD
        // Cargamos los sprites del jugador.
        this.load.spritesheet('jugador', '/assets/sprites/npc01_spritesheet.png', {
            frameWidth: 30,
            frameHeight: 48
        });
=======
        // Carreguem els personatges (un per avatar)
        carregarPersonatges(this);
>>>>>>> origin/dev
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

<<<<<<< HEAD
=======
            // Creem el ressaltat de la zona (daurat, com la resta del casino).
>>>>>>> origin/dev
            const rectangle = this.add.rectangle(
                cx, cy, obj.width, obj.height, 0xf6dc8b, 0.06
            );

            rectangle.setStrokeStyle(2, 0xd4a537, 0.9);
            rectangle.setVisible(false);

<<<<<<< HEAD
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
=======
            // Creem el rètol amb el nom i l'ocupació (tapa el que hi ha pintat al mapa).
            const retol = crearRetol(this, cx, obj.y + RETOL_Y, props.nomSala);
            actualitzarRetol(retol, 0, props.capacitat);

            this.zones[obj.name] = {
                rectangle: rectangle,
                retol: retol,
>>>>>>> origin/dev
                nom: props.nomSala,
                capacitat: props.capacitat
            };
        });

<<<<<<< HEAD
        // Buscamos el punto de aparición del jugador.
=======
        quanArribiLaLletra(Object.values(this.zones).map((zona) => zona.retol));

        // Busquem el punt d'aparició del jugador
>>>>>>> origin/dev
        const spawn = map.getObjectLayer('spawn').objects.find(
            (obj) => obj.name === 'playerSpawn'
        );

<<<<<<< HEAD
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
=======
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
>>>>>>> origin/dev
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

<<<<<<< HEAD
        // Configuramos los controles.
=======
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
>>>>>>> origin/dev
        this.cursors = this.input.keyboard.createCursorKeys();
        this.teclesWASD = this.input.keyboard.addKeys('W,A,S,D');
        this.teclaE = this.input.keyboard.addKey('E');

<<<<<<< HEAD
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
=======

        // Creem les animacions de caminar de tots els personatges
        crearAnimacionsPersonatges(this);

        // Escoltem els canvis del perfil del jugador: nom, color (l'anell) i avatar (el personatge)
        this.rebrePerfil = ({ nom, color, avatar }) => {
            this.etiqueta.setText(nom);
            this.anell.setFillStyle(colorPhaser(color), 0.55);
            this.avatar = clauAvatar(this, avatar);
            this.jugador.setTexture(this.avatar, fotogramaQuiet(this.direccio));
>>>>>>> origin/dev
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

<<<<<<< HEAD
        // Círculo visual de proximidad.
=======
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

        // Creem l'àrea de proximitat del jugador: un cercle daurat suau que només
        // surt quan hi ha algú a prop (ho decideix Multiplayer.actualitzarEspai).
>>>>>>> origin/dev
        this.areaProximitat = this.add.circle(
            this.jugador.x,
            this.jugador.y,
            RADI_PROXIMITAT,
            0xf6dc8b,
            0.04
        );

        this.areaProximitat.setStrokeStyle(1.5, 0xf6dc8b, 0.35);
        this.areaProximitat.setDepth(1);
        this.areaProximitat.setVisible(false);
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

<<<<<<< HEAD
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
=======
    // Comprovem si el jugador està a prop d'una màquina
>>>>>>> origin/dev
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

<<<<<<< HEAD
    // Comprobamos si estamos cerca de una mesa de ruleta.
    comprovarProximitatRuleta() {
        // Si hay una máquina cerca, tiene prioridad.
        if (this.textInteraccio.visible) return;
=======
    // Ressaltem la zona on es troba el jugador.
    actualitzarZona(nomZona) {
        for (const nom of Object.keys(this.zones)) {
            const zona = this.zones[nom];
            zona.rectangle.setVisible(nom === nomZona);
            marcarRetol(zona.retol, nom === nomZona);
        }
    }
>>>>>>> origin/dev

        for (const mesa of this.mesesRuleta) {
            const distancia = Phaser.Math.Distance.Between(
                this.jugador.x,
                this.jugador.y,
                mesa.x,
                mesa.y
            );

<<<<<<< HEAD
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
=======
            // si és plena, la fitxa es posa vermella
            actualitzarRetol(zona.retol, quantitat, zona.capacitat);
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
>>>>>>> origin/dev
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

<<<<<<< HEAD
            this.jugador.anims.play(`caminar-${this.direccio}`, true);
=======
            // Reproduïm l'animació del seu personatge segons la direcció
            this.jugador.anims.play(animacioCaminar(this.avatar, this.direccio), true);
>>>>>>> origin/dev
        } else {
            this.jugador.anims.stop();
<<<<<<< HEAD
            this.jugador.setFrame(this.frameQuiets[this.direccio]);
        }

        this.etiqueta.setPosition(this.jugador.x, this.jugador.y - 30);
=======
            this.jugador.setFrame(fotogramaQuiet(this.direccio));
        }
        // L'etiqueta i l'anell de color segueixen el jugador
        this.etiqueta.setPosition(this.jugador.x, this.jugador.y + NOM_Y);
        this.anell.setPosition(this.jugador.x, this.jugador.y + PEUS_Y);
>>>>>>> origin/dev

        this.multijugador.actualitzar();

        this.comprovarProximitat();
        this.comprovarProximitatRuleta();

        this.areaProximitat.setPosition(this.jugador.x, this.jugador.y);
<<<<<<< HEAD
        this.icones.setPosition(this.jugador.x, this.jugador.y - 48);
=======

        // Actualitzem la posició dels indicadors.
        this.icones.setPosition(this.jugador.x, this.jugador.y + ICONES_Y);

>>>>>>> origin/dev
    }
}
