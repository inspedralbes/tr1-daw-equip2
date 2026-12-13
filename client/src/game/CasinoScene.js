import Phaser from 'phaser'
import { eventBus } from '../services/eventBus.js'
import { Multiplayer } from './Multiplayer.js'
import { Ruleta } from './Ruleta.js'
import { crearIndicadorTecla } from './indicadorTecla.js'
import {
  carregarPersonatges,
  crearAnimacionsPersonatges,
  clauAvatar,
  animacioCaminar,
  fotogramaQuiet,
  colorPhaser,
  PEUS_Y,
  NOM_Y,
  ICONES_Y,
} from './personatges.js'
import {
  crearRetol,
  actualitzarRetol,
  marcarRetol,
  quanArribiLaLletra,
  RETOL_Y,
} from './retols.js'

const ALCADA_VISIBLE = 600
const RADI_PROXIMITAT = 130
// Radi de les taules de ruleta: al servidor és 100 (shared/zonas.js). Una mica menys,
// perquè la posició del servidor arriba amb retard i no et tregui de la taula abans d'hora
const RADI_TAULA_RULETA = 90

export class CasinoScene extends Phaser.Scene {
  constructor() {
    super('CasinoScene')
  }

  preload() {
    this.load.image('tiles_casino', '/assets/tilesets/casino_tiles.png')
    this.load.tilemapTiledJSON('mapa_casino', '/assets/maps/casino.json')
    carregarPersonatges(this)

    // Carregar efectes de so
    this.load.audio('entrada', 'assets/sounds/entrada.ogg');
    this.load.audio('tragaperras', 'assets/sounds/tragaperras.ogg');
    this.load.audio('ruleta', 'assets/sounds/ruleta.ogg');
    this.load.audio('blackjack', 'assets/sounds/blackjack.ogg');
    this.load.audio('barallar', 'assets/sounds/barallar.ogg');
    this.load.audio('premi', 'assets/sounds/premi.ogg');
    this.load.audio('trucada-inici', 'assets/sounds/trucada-inici.ogg');
    this.load.audio('trucada-fi', 'assets/sounds/trucada-fi.ogg');
    this.load.audio('empat', 'assets/sounds/empat.ogg');
    this.load.audio('perdua', 'assets/sounds/perdua.ogg');
    this.load.audio('fitxes', 'assets/sounds/fitxes.ogg');
    this.load.audio('aposta', 'assets/sounds/aposta.ogg');
    this.load.audio('passos', 'assets/sounds/passos.ogg');
    
    }

  create() {
    const map = this.make.tilemap({ key: 'mapa_casino' })
    const tileset = map.addTilesetImage('casino_lujo', 'tiles_casino')

    map.createLayer('floor', tileset, 0, 0)
    map.createLayer('walls', tileset, 0, 0)
    map.createLayer('furniture', tileset, 0, 0)
    map.createLayer('decorations', tileset, 0, 0)

    this.zones = {}
    map.getObjectLayer('zones')?.objects.forEach((obj) => {
      const props = this.obtenirPropietats(obj)
      const cx = obj.x + (obj.width || 0) / 2
      const cy = obj.y + (obj.height || 0) / 2
      const rectangle = this.add.rectangle(cx, cy, obj.width, obj.height, 0xf6dc8b, 0.06)

      rectangle.setStrokeStyle(2, 0xd4a537, 0.9)
      rectangle.setVisible(false)

      const retol = crearRetol(this, cx, obj.y + RETOL_Y, props.nomSala)
      actualitzarRetol(retol, 0, props.capacitat)
      this.zones[obj.name] = {
        rectangle,
        // la mida de la zona, una mica més petita: per no deixar-te'n sortir a mitja partida
        limit: new Phaser.Geom.Rectangle(obj.x + 8, obj.y + 8, obj.width - 16, obj.height - 16),
        retol,
        nom: props.nomSala,
        capacitat: props.capacitat,
      }
    })
    quanArribiLaLletra(Object.values(this.zones).map((zona) => zona.retol))

    const spawn = map.getObjectLayer('spawn').objects.find((obj) => obj.name === 'playerSpawn')
    this.direccio = 'avall'
    this.avatar = clauAvatar(this, null)
    this.jugador = this.physics.add.sprite(
      spawn.x,
      spawn.y,
      this.avatar,
      fotogramaQuiet(this.direccio),
    )
    this.jugador.body.setSize(22, 14).setOffset(21, 48)
    this.anell = this.add.ellipse(spawn.x, spawn.y + PEUS_Y, 30, 10, 0xffffff, 0.55)
    this.etiqueta = this.add.text(
      this.jugador.x,
      this.jugador.y + NOM_Y,
      'Jugador',
      { fontSize: '13px', fontFamily: 'sans-serif', color: '#ffffff', backgroundColor: '#0f172a88' },
    ).setOrigin(0.5)
    this.icones = this.add.text(this.jugador.x, this.jugador.y + ICONES_Y, '', {
      fontSize: '11px',
      backgroundColor: '#0f172a88',
    }).setOrigin(0.5)
    this.icones.setDepth(22)
    this.icones.setVisible(false)

    this.obstacles = this.physics.add.staticGroup()
    map.getObjectLayer('collisions')?.objects.forEach((obj) => {
      const obstacle = this.add.rectangle(
        obj.x + obj.width / 2,
        obj.y + obj.height / 2,
        obj.width,
        obj.height,
      )
      this.obstacles.add(obstacle)
    })
    this.physics.add.collider(this.jugador, this.obstacles)

    this.maquines = []
    this.puntCaja = null
    this.zonaBarra = null
    this.taulesRuleta = {}
    map.getObjectLayer('interactives')?.objects.forEach((obj) => {
      const tipus = this.obtenirPropietats(obj).tipus
      if (tipus === 'slot') {
        this.maquines.push({ nom: obj.name, x: obj.x, y: obj.y })
      } else if (tipus === 'caixa' && obj.name === 'caixa') {
        this.puntCaja = { x: obj.x, y: obj.y }
      } else if (tipus === 'barra') {
        // davant del mostrador del bar: aquí es demanen les begudes
        this.zonaBarra = new Phaser.Geom.Rectangle(obj.x, obj.y, obj.width, obj.height)
      } else if (tipus === 'roulette') {
        this.taulesRuleta[obj.name] = new Phaser.Geom.Circle(obj.x, obj.y, RADI_TAULA_RULETA)
      }
    })

    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels)
    this.cameras.main.startFollow(this.jugador)
    this.margeDret = 0
    this.margeBaix = 0
    this.ajustarCamara = () => {
      const { width, height } = this.scale.gameSize
      const lliure = Math.max(1, width - this.margeDret)
      const zoom = Math.max(
        height / ALCADA_VISIBLE,
        lliure / map.widthInPixels,
        height / map.heightInPixels,
      )
      const tapat = this.margeDret / zoom
      const tapatBaix = this.margeBaix / zoom
      const camara = this.cameras.main

      camara.setZoom(zoom)
      camara.setBounds(0, 0, map.widthInPixels + tapat, map.heightInPixels + tapatBaix)
      camara.followOffset.x = -tapat / 2
      this.tweens.killTweensOf(camara.followOffset)
      this.tweens.add({
        targets: camara.followOffset,
        y: -tapatBaix / 2,
        duration: 350,
        ease: 'Sine.easeOut',
      })
    }
    this.ajustarCamara()
    this.scale.on('resize', this.ajustarCamara)

    this.rebreMargeDret = (px) => {
      this.margeDret = Math.max(0, Number(px) || 0)
      this.ajustarCamara()
    }
    this.rebreMargeBaix = (px) => {
      this.margeBaix = Math.max(0, Number(px) || 0)
      this.ajustarCamara()
    }
    eventBus.on('joc:marge-dret', this.rebreMargeDret)
    eventBus.on('joc:marge-baix', this.rebreMargeBaix)

    this.cursors = this.input.keyboard.createCursorKeys()
    this.teclesWASD = this.input.keyboard.addKeys('W,A,S,D')
    this.teclaE = this.input.keyboard.addKey('E')
    crearAnimacionsPersonatges(this)

    this.rebrePerfil = ({ nom, color, avatar }) => {
      this.etiqueta.setText(nom)
      this.anell.setFillStyle(colorPhaser(color), 0.55)
      this.avatar = clauAvatar(this, avatar)
      this.jugador.setTexture(this.avatar, fotogramaQuiet(this.direccio))
    }
    this.rebreEstatTrucada = (estat) => this.actualitzarIcones(estat)
    this.rebreOcupacio = (tots) => this.actualitzarOcupacio(tots)
    this.rebreZona = (nomZona) => this.actualitzarZona(nomZona)
    this.rebreCorreccio = (posicio) => {
      this.jugador.body.reset(posicio.x, posicio.y)
      this.jugador.setVelocity(0, 0)
    }
    this.bloquejarTeclat = (bloquejar) => {
      this.input.keyboard.enabled = !bloquejar
      if (bloquejar) {
        this.input.keyboard.disableGlobalCapture()
        this.input.keyboard.resetKeys()
      } else {
        this.input.keyboard.enableGlobalCapture()
      }
    }
    this.rebreControls = (bloquejat) => this.bloquejarControls(bloquejat)
    // Partida a mitges (useBloqueigPartida): d'on no pots sortir, o null
    this.limitPartida = null
    this.rebreLimit = (limit) => {
      if (limit?.joc === 'blackjack') this.limitPartida = this.zones.blackjack?.limit ?? null
      else if (limit?.joc === 'ruleta') this.limitPartida = this.taulesRuleta[limit.mesaId] ?? null
      else this.limitPartida = null
    }

    eventBus.on('perfil:local', this.rebrePerfil)
    eventBus.on('trucada:local', this.rebreEstatTrucada)
    eventBus.on('zones:ocupacio', this.rebreOcupacio)
    eventBus.on('zona:actual', this.rebreZona)
    eventBus.on('jugador:corregir-posicio', this.rebreCorreccio)
    eventBus.on('teclat:bloquejar', this.bloquejarTeclat)
    eventBus.on('controls:bloquear', this.rebreControls)
    eventBus.on('controls:bloquejar', this.rebreControls)
    eventBus.on('partida:limit', this.rebreLimit)

    // Reproduïm els efectes de so que arriben des de Vue
    this.rebreSo = (so) => {
        this.sound.play(so, { volume: 0.5 })
    }
    eventBus.on('so:reproduir', this.rebreSo)

    // Una beguda de la barra: la icona surt a sobre de qui l'ha demanada
    this.rebreBeguda = (beguda) => this.mostrarBeguda(beguda)
    eventBus.on('bar:beguda', this.rebreBeguda)

    this.multijugador = new Multiplayer(this)
    this.ruleta = new Ruleta(this)
    this.ruleta.carregar(map)
    // «Prem E» a sobre de les màquines i de la caixa
    this.indicadorE = crearIndicadorTecla(this)

    this.areaProximitat = this.add.circle(
      this.jugador.x,
      this.jugador.y,
      RADI_PROXIMITAT,
      0xf6dc8b,
      0.04,
    )
    this.areaProximitat.setStrokeStyle(1.5, 0xf6dc8b, 0.35)
    this.areaProximitat.setDepth(1)
    this.areaProximitat.setVisible(false)
    this.jugador.setDepth(2)

    this.sound.play('entrada', { volume: 0.5 });
    eventBus.emit('preparat')

    let netejat = false
    const netejar = () => {
      if (netejat) return
      netejat = true
      this.multijugador.destroy()
      this.ruleta.destroy()
      this.scale.off('resize', this.ajustarCamara)
      eventBus.off('joc:marge-dret', this.rebreMargeDret)
      eventBus.off('joc:marge-baix', this.rebreMargeBaix)
      eventBus.off('perfil:local', this.rebrePerfil)
      eventBus.off('trucada:local', this.rebreEstatTrucada)
      eventBus.off('zones:ocupacio', this.rebreOcupacio)
      eventBus.off('zona:actual', this.rebreZona)
      eventBus.off('jugador:corregir-posicio', this.rebreCorreccio)
      eventBus.off('teclat:bloquejar', this.bloquejarTeclat)
      eventBus.off('controls:bloquear', this.rebreControls)
      eventBus.off('controls:bloquejar', this.rebreControls)
      eventBus.off('partida:limit', this.rebreLimit)
      eventBus.off('so:reproduir', this.rebreSo)
      eventBus.off('bar:beguda', this.rebreBeguda)
    }
    this.events.once('shutdown', netejar)
    this.events.once('destroy', netejar)

    this.ultimPas = 0
  }

  obtenirPropietats(obj) {
    const resultat = {}
    ;(obj.properties || []).forEach((propietat) => {
      resultat[propietat.name] = propietat.value
    })
    return resultat
  }

  comprovarProximitat() {
    this.indicadorE.amagar()
    for (const maquina of this.maquines) {
      const distancia = Phaser.Math.Distance.Between(
        this.jugador.x,
        this.jugador.y,
        maquina.x,
        maquina.y,
      )
      if (distancia > 48) continue

      this.indicadorE.mostrar('Jugar', maquina.x, maquina.y - 22)
      if (Phaser.Input.Keyboard.JustDown(this.teclaE)) {
        eventBus.emit('slot:obrir', maquina.nom)
      }
      return
    }

    // A la barra, l'indicador va a sobre del jugador: el mostrador és a la vora del mapa
    // i el tapa el panell de l'esquerra
    if (this.zonaBarra?.contains(this.jugador.x, this.jugador.y)) {
      this.indicadorE.mostrar('Demanar', this.jugador.x, this.jugador.y + ICONES_Y - 10)
      if (Phaser.Input.Keyboard.JustDown(this.teclaE)) {
        eventBus.emit('bar:obrir')
      }
      return
    }

    if (!this.puntCaja) return

    const distanciaCaja = Phaser.Math.Distance.Between(
      this.jugador.x,
      this.jugador.y,
      this.puntCaja.x,
      this.puntCaja.y,
    )
    if (distanciaCaja <= 48) {
      this.indicadorE.mostrar('Recàrrega', this.puntCaja.x, this.puntCaja.y - 28)
      if (Phaser.Input.Keyboard.JustDown(this.teclaE)) {
        eventBus.emit('caja:obrir')
      }
    }
  }

  // La icona de la beguda apareix a sobre del cap, puja i s'esvaeix
  mostrarBeguda({ id, icona, propia }) {
    const qui = propia ? this.jugador : this.multijugador.remots.get(id)?.grup
    if (!qui) return

    const bombolla = this.add.text(qui.x, qui.y + ICONES_Y - 16, icona, {
      fontSize: '22px',
      resolution: 2,
    }).setOrigin(0.5).setDepth(31).setScale(0.3)

    this.tweens.chain({
      targets: bombolla,
      tweens: [
        { scale: 1, duration: 250, ease: 'Back.easeOut' },
        { y: bombolla.y - 28, alpha: 0, delay: 1600, duration: 1200, ease: 'Sine.easeIn' },
      ],
      onComplete: () => bombolla.destroy(),
    })
  }

  actualitzarZona(nomZona) {
    for (const nom of Object.keys(this.zones)) {
      const zona = this.zones[nom]
      zona.rectangle.setVisible(nom === nomZona)
      marcarRetol(zona.retol, nom === nomZona)
    }
  }

  actualitzarOcupacio(tots) {
    for (const nom of Object.keys(this.zones)) {
      const zona = this.zones[nom]
      actualitzarRetol(zona.retol, tots[nom] ?? 0, zona.capacitat)
    }
  }

  // Amb una partida a mitges, el pas que et trauria de la taula no es fa (per eixos: pots
  // seguir caminant per la vora) i surt l'avís, com a molt un cop cada 2 segons
  limitarMoviment(velocitat, time) {
    const limit = this.limitPartida
    if (!limit) return
    const { x, y } = this.jugador
    // si ja eres fora (p. ex. en tornar d'una reconnexió), no et tanquem a fora
    if (!limit.contains(x, y)) return

    const anticipacio = 0.06 // segons: on seràs d'aquí a uns quants frames
    let aturat = false
    if (velocitat.x !== 0 && !limit.contains(x + velocitat.x * anticipacio, y)) {
      velocitat.x = 0
      aturat = true
    }
    if (velocitat.y !== 0 && !limit.contains(x, y + velocitat.y * anticipacio)) {
      velocitat.y = 0
      aturat = true
    }
    if (!limit.contains(x + velocitat.x * anticipacio, y + velocitat.y * anticipacio)) {
      velocitat.set(0, 0)
      aturat = true
    }

    if (aturat && time - (this.ultimAvisLimit ?? -Infinity) > 2000) {
      this.ultimAvisLimit = time
      eventBus.emit('partida:no-pots-sortir')
    }
  }

  bloquejarControls(bloquejat) {
    this.input.keyboard.enabled = !bloquejat
    if (bloquejat && this.jugador) {
      this.input.keyboard.resetKeys()
      this.jugador.setVelocity(0, 0)
      this.jugador.anims.stop()
      this.jugador.setFrame(fotogramaQuiet(this.direccio))
    }
  }

  actualitzarIcones(usuari) {
    const icones = []
    if (usuari.enLlamada) {
      icones.push('📞')
      if (!usuari.microActivo) icones.push('🎙️❌')
      if (!usuari.camaraActiva) icones.push('📷❌')
    }
    this.icones.setText(icones.join(' '))
    this.icones.setVisible(icones.length > 0)
  }

  update(time) {
    if (!this.jugador) return

     // Reproduïm els passos quan el jugador es mou
    if (this.jugador.body.deltaX() !== 0 ||
        this.jugador.body.deltaY() !== 0) {
        if (time - this.ultimPas >= 350) {
            this.sound.play('passos', { volume: 0.15 })
            this.ultimPas = time
        }
    }

    let vx = 0
    let vy = 0
    if (this.cursors.left.isDown || this.teclesWASD.A.isDown) vx = -1
    if (this.cursors.right.isDown || this.teclesWASD.D.isDown) vx = 1
    if (this.cursors.up.isDown || this.teclesWASD.W.isDown) vy = -1
    if (this.cursors.down.isDown || this.teclesWASD.S.isDown) vy = 1

    const velocitat = new Phaser.Math.Vector2(vx, vy).normalize().scale(160)
    this.limitarMoviment(velocitat, time)
    this.jugador.setVelocity(velocitat.x, velocitat.y)
    if (vx !== 0 || vy !== 0) {
      this.direccio = Math.abs(vx) > Math.abs(vy)
        ? (vx < 0 ? 'esquerra' : 'dreta')
        : (vy < 0 ? 'amunt' : 'avall')
    }
    // si la vora de la taula t'atura, et quedes quiet mirant cap on volies anar
    if (velocitat.x !== 0 || velocitat.y !== 0) {
      this.jugador.anims.play(animacioCaminar(this.avatar, this.direccio), true)
    } else {
      this.jugador.anims.stop()
      this.jugador.setFrame(fotogramaQuiet(this.direccio))
    }

    this.etiqueta.setPosition(this.jugador.x, this.jugador.y + NOM_Y)
    this.anell.setPosition(this.jugador.x, this.jugador.y + PEUS_Y)
    this.multijugador.actualitzar()
    this.comprovarProximitat()
    this.areaProximitat.setPosition(this.jugador.x, this.jugador.y)
    this.icones.setPosition(this.jugador.x, this.jugador.y + ICONES_Y)
  }
}
