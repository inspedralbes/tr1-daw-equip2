/* global process */
// Prova de l'escurabutxaques del servidor (MIG-08).
//
//   docker compose up            (o el servidor en marxa d'una altra manera)
//   cd client && node test-escurabutxaques.mjs
//
// 1. Les regles del joc (sense servidor): la taula de premis i quant torna la màquina.
// 2. El servidor de veritat: un jugador amb un compte nou (1000 fitxes) prova cada error,
//    camina fins a les màquines i tira. Al final es comprova que el saldo s'ha desat a la BD.
import { createRequire } from 'node:module'
import { io } from 'socket.io-client'
import EVENTOS from './src/services/eventos.js'
import { URL_SERVIDOR, crearCompte } from './test-comptes.mjs'

const require = createRequire(import.meta.url)
const { SIMBOLS, PREMIS_TRIO, generarRodets, calcularPremi, apostaValida } =
    require('../server/sockets/escurabutxaques.js')

let errors = 0
function comprovar(condicio, descripcio) {
    console.log(`${condicio ? 'OK   ' : 'ERROR'} ${descripcio}`)
    if (!condicio) errors++
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// ── 1. Regles del joc ──
function provarRegles() {
    console.log('--- REGLES DEL JOC ---')
    comprovar(calcularPremi(['7️⃣', '7️⃣', '7️⃣'], 10) === 500, 'tres 7️⃣: l\'aposta per 50')
    comprovar(calcularPremi(['🍒', '🍒', '🍒'], 10) === 50, 'tres 🍒: l\'aposta per 5')
    comprovar(calcularPremi(['🍒', '🍒', '🍋'], 10) === 10, 'dos iguals (1r i 2n): es recupera l\'aposta')
    comprovar(calcularPremi(['🍋', '🍒', '🍋'], 10) === 10, 'dos iguals (1r i 3r): es recupera l\'aposta')
    comprovar(calcularPremi(['🍒', '🍋', '🔔'], 10) === 0, 'tots diferents: es perd')

    // Totes les tirades possibles (6 × 6 × 6 = 216): quant torna de mitjana per cada fitxa apostada.
    let retorn = 0
    for (const a of SIMBOLS) for (const b of SIMBOLS) for (const c of SIMBOLS) retorn += calcularPremi([a, b, c], 1)
    const percentatge = (retorn / 216) * 100
    comprovar(percentatge > 85 && percentatge < 100, `la màquina torna el ${percentatge.toFixed(1)} % (la banca guanya)`)
    comprovar(Object.keys(PREMIS_TRIO).length === SIMBOLS.length, 'tots els símbols tenen premi de trio')

    const vistos = new Set()
    let totsValids = true
    for (let i = 0; i < 2000; i++) {
        const rodets = generarRodets()
        if (rodets.length !== 3 || !rodets.every((s) => SIMBOLS.includes(s))) totsValids = false
        rodets.forEach((s) => vistos.add(s))
    }
    comprovar(totsValids && vistos.size === SIMBOLS.length, 'generarRodets: 3 símbols vàlids i surten tots')

    comprovar(apostaValida(1) && apostaValida(100), 'aposta: 1 i 100 són vàlides')
    comprovar(![0, 101, -5, 10.5, '10', null].some(apostaValida), 'aposta: 0, 101, -5, 10.5, "10" i null no ho són')
}

// ── 2. El servidor ──
function conectar(socket) {
    return new Promise((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
    })
}

function emitir(socket, evento, datos) {
    return socket.timeout(5000).emitWithAck(evento, datos)
}

// Camina en línia recta, amb passos de menys de 30 px cada 100 ms (el servidor, MIG-04, no deixa anar més ràpid).
async function caminar(socket, desde, fins) {
    const passos = Math.ceil(Math.hypot(fins.x - desde.x, fins.y - desde.y) / 28)
    for (let i = 1; i <= passos; i++) {
        const resposta = await emitir(socket, EVENTOS.ACTUALIZAR_POSICION_JUGADOR, {
            x: desde.x + ((fins.x - desde.x) * i) / passos,
            y: desde.y + ((fins.y - desde.y) * i) / passos,
            direccio: 'dreta',
            movent: true
        })
        if (!resposta.ok) throw new Error(`No es pot caminar: ${resposta.error}`)
        await esperar(100)
    }
}

const tirar = (socket, maquina, aposta) =>
    emitir(socket, EVENTOS.TIRAR_ESCURABUTXAQUES, { maquina, aposta })

async function provarServidor() {
    console.log('--- SERVIDOR ---')
    const { token } = await crearCompte('Eva')
    const socket = io(URL_SERVIDOR, { autoConnect: false, auth: { token } })

    try {
        await conectar(socket)
        const registre = await emitir(socket, EVENTOS.REGISTRAR_JUGADOR, {
            avatar: 'avatar-1',
            color: '#8e44ad'
        })
        if (!registre.ok) throw new Error(registre.error)

        let r = await tirar(socket, 'slot_01', 10)
        comprovar(!r.ok && r.error === 'Has d\'estar dins del casino.', 'des del lobby: error')

        const estat = await emitir(socket, EVENTOS.ACTUALIZAR_ESTADO_JUGADOR, { estado: 'casino' })
        if (!estat.ok) throw new Error(estat.error)

        r = await tirar(socket, 'slot_01', 10)
        comprovar(!r.ok && r.error === 'Has de ser a prop d\'una màquina.', 'des de la recepció (lluny de les màquines): error')

        // De la recepció (640,864) a la zona de les màquines.
        await caminar(socket, { x: 640, y: 864 }, { x: 850, y: 800 })

        r = await tirar(socket, 'slot_99', 10)
        comprovar(!r.ok && r.error === 'Màquina no vàlida.', 'una màquina que no existeix: error')

        for (const aposta of [0, 101, 10.5, '10']) {
            r = await tirar(socket, 'slot_01', aposta)
            comprovar(!r.ok && r.error.startsWith('L\'aposta ha de ser'), `aposta ${JSON.stringify(aposta)}: error`)
        }

        r = await tirar(socket, 'slot_01', 10)
        comprovar(r.ok, 'tirada de 10 fitxes: el servidor l\'accepta')
        comprovar(r.rodets?.length === 3 && r.rodets.every((s) => SIMBOLS.includes(s)), `rodets: ${r.rodets?.join(' ')}`)
        comprovar(r.premi === calcularPremi(r.rodets, 10), `premi correcte segons la taula: ${r.premi}`)
        comprovar(r.saldo === 1000 - 10 + r.premi, `saldo nou: 1000 - 10 + ${r.premi} = ${r.saldo}`)
        const saldo = r.saldo

        r = await tirar(socket, 'slot_01', 10)
        comprovar(!r.ok && r.error === 'La màquina encara gira.', 'una altra tirada abans de 2 s: error')

        await esperar(2050)
        r = await tirar(socket, 'slot_02', 100)
        comprovar(r.ok && r.saldo === saldo - 100 + r.premi, `després de 2 s, tirada de 100: saldo ${saldo} - 100 + ${r.premi} = ${r.saldo}`)

        // El saldo és el del compte, a la BD: el torna /api/auth/jo encara que es tanqui el socket.
        socket.disconnect()
        const jo = await fetch(`${URL_SERVIDOR}/api/auth/jo`, { headers: { Authorization: `Bearer ${token}` } })
        const { usuari } = await jo.json()
        comprovar(usuari?.saldo === r.saldo, `el saldo s'ha desat a la BD: /api/auth/jo diu ${usuari?.saldo}`)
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
