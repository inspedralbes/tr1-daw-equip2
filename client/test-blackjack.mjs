/* global process */
// Prova del blackjack del servidor.
//
//   docker compose up            (o el servidor en marxa d'una altra manera)
//   cd client && node test-blackjack.mjs
//
// 1. Les regles del joc (sense servidor): punts, As, blackjack, crupier, resultats i premis.
// 2. El servidor de veritat: un compte nou (1000 fitxes) prova cada error, camina fins a les
//    taules i juga mans fins que el saldo quadra. Al final es comprova el saldo a la BD.
import { createRequire } from 'node:module'
import { io } from 'socket.io-client'
import EVENTOS from './src/services/eventos.js'
import { URL_SERVIDOR, crearCompte } from './test-comptes.mjs'

const require = createRequire(import.meta.url)
const {
  crearBaralla,
  puntuar,
  esBlackjack,
  jugarCrupier,
  resultatMa,
  calcularPremi,
  apostaValida,
  vistaMa,
} = require('../server/sockets/blackjack.js')

let errors = 0
function comprovar(condicio, descripcio) {
  console.log(`${condicio ? 'OK   ' : 'ERROR'} ${descripcio}`)
  if (!condicio) errors++
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const c = (text) => ({ valor: text.slice(0, -1), pal: text.slice(-1) }) // c('A♠')
const ma = (...textos) => textos.map(c)

// ── 1. Regles del joc ──
function provarRegles() {
  console.log('--- REGLES DEL JOC ---')
  const baralla = crearBaralla()
  const diferents = new Set(baralla.map((x) => x.valor + x.pal))
  comprovar(baralla.length === 52 && diferents.size === 52, 'la baralla té 52 cartes diferents')
  comprovar(
    crearBaralla()
      .map((x) => x.valor + x.pal)
      .join() !== baralla.map((x) => x.valor + x.pal).join(),
    'dues baralles surten barrejades diferent',
  )

  comprovar(puntuar(ma('K♠', '7♥')) === 17, 'K + 7 = 17')
  comprovar(puntuar(ma('A♠', '6♥')) === 17, "A + 6 = 17 (l'As val 11)")
  comprovar(puntuar(ma('A♠', '6♥', '9♦')) === 16, "A + 6 + 9 = 16 (l'As passa a valer 1)")
  comprovar(puntuar(ma('A♠', 'A♥', '9♦')) === 21, 'A + A + 9 = 21')
  comprovar(puntuar(ma('A♠', 'A♥', 'A♦', 'A♣')) === 14, 'quatre asos = 14')
  comprovar(puntuar(ma('K♠', 'Q♥', '5♦')) === 25, "K + Q + 5 = 25 (s'ha passat)")

  comprovar(
    esBlackjack(ma('A♠', 'K♥')) && esBlackjack(ma('10♠', 'A♥')),
    'As + figura o 10 amb 2 cartes: blackjack',
  )
  comprovar(!esBlackjack(ma('7♠', '7♥', '7♦')), '21 amb 3 cartes no és blackjack')

  // La baralla reparteix des del final (pop): la propera carta és el 5♦.
  const crupier = jugarCrupier(ma('10♠', '6♥'), ma('9♣', '5♦'))
  comprovar(
    puntuar(crupier) === 21 && crupier.length === 3,
    'crupier amb 16 demana carta (16 + 5 = 21)',
  )
  comprovar(jugarCrupier(ma('10♠', '7♥'), ma('5♦')).length === 2, 'crupier amb 17 es planta')
  comprovar(
    jugarCrupier(ma('A♠', '6♥'), ma('5♦')).length === 2,
    'crupier amb A + 6 (17 tou) es planta',
  )

  comprovar(resultatMa(ma('K♠', 'Q♥', '5♦'), ma('10♠', '7♥')) === 'perd', 'jugador es passa: perd')
  comprovar(resultatMa(ma('A♠', 'K♥'), ma('10♠', '9♥')) === 'blackjack', 'blackjack del jugador')
  comprovar(resultatMa(ma('A♠', 'K♥'), ma('A♦', 'Q♣')) === 'empat', 'blackjack de tots dos: empat')
  comprovar(
    resultatMa(ma('10♠', '9♥', '2♦'), ma('A♦', 'Q♣')) === 'perd',
    '21 amb 3 cartes contra blackjack: perd',
  )
  comprovar(
    resultatMa(ma('10♠', '8♥'), ma('10♦', '6♣', '9♠')) === 'guanya',
    'el crupier es passa: guanya',
  )
  comprovar(resultatMa(ma('10♠', '8♥'), ma('10♦', '7♣')) === 'guanya', '18 contra 17: guanya')
  comprovar(resultatMa(ma('10♠', '7♥'), ma('10♦', '7♣')) === 'empat', '17 contra 17: empat')
  comprovar(resultatMa(ma('10♠', '7♥'), ma('10♦', '8♣')) === 'perd', '17 contra 18: perd')

  comprovar(calcularPremi('blackjack', 10) === 25, 'blackjack paga 3 a 2: aposta 10 → 25')
  comprovar(calcularPremi('blackjack', 5) === 12, "blackjack amb 5: 5 + 7 (s'arrodoneix cap avall)")
  comprovar(
    calcularPremi('guanya', 10) === 20 &&
      calcularPremi('empat', 10) === 10 &&
      calcularPremi('perd', 10) === 0,
    'guanya ×2, empat retorna, perd 0',
  )

  comprovar(apostaValida(1) && apostaValida(100), 'aposta: 1 i 100 són vàlides')
  comprovar(
    ![0, 101, -5, 10.5, '10', null].some(apostaValida),
    'aposta: 0, 101, -5, 10.5, "10" i null no ho són',
  )

  const vista = vistaMa({
    taula: 'blackjack_01',
    aposta: 10,
    jugador: ma('10♠', '6♥'),
    crupier: ma('K♦', 'A♣'),
    acabada: false,
    resultat: null,
    premi: 0,
  })
  comprovar(
    vista.crupier[1].amagada === true && !('valor' in vista.crupier[1]),
    "mentre es juga, la 2a carta del crupier no s'envia",
  )
  comprovar(
    vista.puntsCrupier === 10 && vista.potDoblar,
    'només compten les cartes visibles del crupier; es pot doblar',
  )
  comprovar(
    !('baralla' in vista) && !('usuariId' in vista),
    "la baralla i l'usuari no s'envien al client",
  )
}

// ── 2. El servidor ──
function conectar(socket) {
  return new Promise((resolve, reject) => {
    socket.once('connect', resolve)
    socket.once('connect_error', reject)
    socket.connect()
  })
}

function emitir(socket, evento, datos = {}) {
  return socket.timeout(5000).emitWithAck(evento, datos)
}

// Camina en línia recta, amb passos de menys de 30 px cada 100 ms (MIG-04 no deixa anar més ràpid).
async function caminar(socket, desde, fins) {
  const passos = Math.ceil(Math.hypot(fins.x - desde.x, fins.y - desde.y) / 28)
  for (let i = 1; i <= passos; i++) {
    const resposta = await emitir(socket, EVENTOS.ACTUALIZAR_POSICION_JUGADOR, {
      x: desde.x + ((fins.x - desde.x) * i) / passos,
      y: desde.y + ((fins.y - desde.y) * i) / passos,
      direccio: 'amunt',
      movent: true,
    })
    if (!resposta.ok) throw new Error(`No es pot caminar: ${resposta.error}`)
    await esperar(100)
  }
}

async function provarServidor() {
  console.log('--- SERVIDOR ---')
  const { token } = await crearCompte('Black')
  const socket = io(URL_SERVIDOR, { autoConnect: false, auth: { token } })

  try {
    await conectar(socket)
    const registre = await emitir(socket, EVENTOS.REGISTRAR_JUGADOR, {
      avatar: 'avatar-1',
      color: '#8e44ad',
    })
    if (!registre.ok) throw new Error(registre.error)

    let r = await emitir(socket, EVENTOS.REPARTIR_BLACKJACK, { taula: 'blackjack_01', aposta: 10 })
    comprovar(!r.ok && r.error === "Has d'estar dins del casino.", 'des del lobby: error')

    const estat = await emitir(socket, EVENTOS.ACTUALIZAR_ESTADO_JUGADOR, { estado: 'casino' })
    if (!estat.ok) throw new Error(estat.error)

    r = await emitir(socket, EVENTOS.REPARTIR_BLACKJACK, { taula: 'blackjack_01', aposta: 10 })
    comprovar(
      !r.ok && r.error === 'Has de ser a una taula de blackjack.',
      'des de la recepció: error',
    )

    r = await emitir(socket, EVENTOS.PLANTARSE_BLACKJACK)
    comprovar(!r.ok && r.error === 'No tens cap mà en joc.', 'plantar-se sense mà: error')

    // De la recepció (640, 864) cap amunt fins a la zona del blackjack (736-1232, 64-352).
    await caminar(socket, { x: 640, y: 864 }, { x: 760, y: 640 })
    await caminar(socket, { x: 760, y: 640 }, { x: 900, y: 320 })

    r = await emitir(socket, EVENTOS.REPARTIR_BLACKJACK, { taula: 'blackjack_09', aposta: 10 })
    comprovar(!r.ok && r.error === 'Taula no vàlida.', 'una taula que no existeix: error')
    for (const aposta of [0, 101, 10.5, '10']) {
      r = await emitir(socket, EVENTOS.REPARTIR_BLACKJACK, { taula: 'blackjack_01', aposta })
      comprovar(
        !r.ok && r.error.startsWith("L'aposta ha de ser"),
        `aposta ${JSON.stringify(aposta)}: error`,
      )
    }

    // Es juguen mans fins a provar-ho tot. Estratègia senzilla: carta fins a 17.
    let saldo = 1000
    let mans = 0
    let vistes = { acabadaAlRepartir: false, doblada: false, demanada: false }
    while (mans < 25 && !(vistes.doblada && vistes.demanada)) {
      mans++
      const aposta = 10
      r = await emitir(socket, EVENTOS.REPARTIR_BLACKJACK, { taula: 'blackjack_02', aposta })
      if (!r.ok) throw new Error(`repartir: ${r.error}`)
      comprovar(
        r.ma.jugador.length === 2 && r.ma.crupier.length === 2,
        `mà ${mans}: 2 cartes cadascú`,
      )
      saldo -= aposta

      if (r.ma.acabada) {
        vistes.acabadaAlRepartir = true
      } else {
        comprovar(r.saldo === saldo, `mà ${mans}: s'ha restat l'aposta (${r.saldo})`)
        const segona = await emitir(socket, EVENTOS.REPARTIR_BLACKJACK, {
          taula: 'blackjack_02',
          aposta,
        })
        comprovar(
          !segona.ok && segona.error === 'Ja tens una mà en joc.',
          `mà ${mans}: no es pot obrir una altra mà`,
        )

        if (!vistes.doblada && mans % 2 === 0) {
          r = await emitir(socket, EVENTOS.DOBLAR_BLACKJACK)
          comprovar(
            r.ok && r.ma.acabada && r.ma.jugador.length === 3 && r.ma.aposta === 20,
            `mà ${mans}: doblar = una carta, aposta 20 i s'acaba`,
          )
          saldo -= aposta
          vistes.doblada = true
        } else {
          while (!r.ma.acabada && r.ma.puntsJugador < 17) {
            r = await emitir(socket, EVENTOS.DEMANAR_CARTA_BLACKJACK)
            if (!r.ok) throw new Error(`carta: ${r.error}`)
            vistes.demanada = true
            if (!r.ma.acabada) {
              const doble = await emitir(socket, EVENTOS.DOBLAR_BLACKJACK)
              comprovar(
                !doble.ok && doble.error.startsWith('Només pots doblar'),
                `mà ${mans}: no es pot doblar amb 3 cartes`,
              )
            }
          }
          if (!r.ma.acabada) r = await emitir(socket, EVENTOS.PLANTARSE_BLACKJACK)
        }
      }

      const m = r.ma
      comprovar(
        m.acabada && m.crupier.every((x) => !x.amagada),
        `mà ${mans}: acabada i el crupier ensenya les cartes`,
      )
      comprovar(
        m.resultat === resultatMa(m.jugador, m.crupier),
        `mà ${mans}: resultat correcte (${m.puntsJugador} contra ${m.puntsCrupier}: ${m.resultat})`,
      )
      comprovar(
        m.premi === calcularPremi(m.resultat, m.aposta),
        `mà ${mans}: premi correcte (${m.premi})`,
      )
      comprovar(
        m.puntsJugador > 21 || puntuar(m.crupier) >= 17,
        `mà ${mans}: el crupier ha jugat fins a 17 (si calia)`,
      )
      saldo += m.premi
      comprovar(r.saldo === saldo, `mà ${mans}: saldo ${r.saldo} = ${saldo}`)
    }
    comprovar(
      vistes.doblada && vistes.demanada,
      `s'ha provat demanar carta i doblar (${mans} mans)`,
    )

    socket.disconnect()
    const jo = await fetch(`${URL_SERVIDOR}/api/auth/jo`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const { usuari } = await jo.json()
    comprovar(
      usuari?.saldo === saldo,
      `el saldo s'ha desat a la BD: /api/auth/jo diu ${usuari?.saldo}`,
    )
  } catch (error) {
    console.error('Error durant la prova:', error)
    errors++
  } finally {
    socket.disconnect()
  }
}

provarRegles()
await provarServidor()
console.log(errors ? `--- ${errors} ERRORS ---` : '--- TOT CORRECTE ---')
process.exit(errors ? 1 : 0)
