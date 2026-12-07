/* global process */
// Prova del xat del servidor (MIG-06).
//
//   docker compose up            (o el servidor en marxa d'una altra manera)
//   cd client && node test-chat.mjs
//
// Ana i Biel entren al casino (tots dos surten a la recepció, la mateixa zona),
// en Dani entra i camina fins al passadís (sense zona) i la Clara es queda al lobby.
// Es comprova qui rep cada missatge i els errors.
// Cada jugador té el seu compte (des de MIG-07, sense token no es pot connectar).
import { io } from 'socket.io-client'
import EVENTOS from './src/services/eventos.js'
import { URL_SERVIDOR, crearCompte } from './test-comptes.mjs'

let errors = 0
function comprovar(condicio, descripcio) {
    console.log(`${condicio ? 'OK   ' : 'ERROR'} ${descripcio}`)
    if (!condicio) errors++
}

// Espera uns mil·lisegons (perquè arribin els missatges als altres).
const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Connecta un client al servidor.
function conectar(socket) {
    return new Promise((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
    })
}

// Envia un esdeveniment i espera la resposta del servidor.
function emitir(socket, evento, datos) {
    return socket.timeout(5000).emitWithAck(evento, datos)
}

// Crea un jugador: el compte, el connecta amb el token, el registra i, si cal, l'entra al casino.
// Guarda tots els missatges del xat que li arriben a `rebuts`.
async function crearJugador(nombre, color, entrarAlCasino) {
    const { token } = await crearCompte(nombre, { nom: nombre })
    const socket = io(URL_SERVIDOR, { autoConnect: false, auth: { token } })
    const rebuts = []
    socket.on(EVENTOS.MENSAJE_CHAT, (mensaje) => rebuts.push(mensaje))

    await conectar(socket)
    const registre = await emitir(socket, EVENTOS.REGISTRAR_JUGADOR, {
        nombre,
        avatar: 'avatar-1',
        color
    })
    if (!registre.ok) throw new Error(`Registre de ${nombre}: ${registre.error}`)

    if (entrarAlCasino) {
        const estat = await emitir(socket, EVENTOS.ACTUALIZAR_ESTADO_JUGADOR, { estado: 'casino' })
        if (!estat.ok) throw new Error(`${nombre} no pot entrar al casino: ${estat.error}`)
    }
    return { socket, rebuts }
}

// Envia un missatge i espera que arribi a tothom abans de continuar.
async function enviar(jugador, canal, text) {
    const resposta = await emitir(jugador.socket, EVENTOS.ENVIAR_MENSAJE, { canal, text })
    await esperar(200)
    return resposta
}

// Camina des de la recepció (on surt tothom, 640,864) fins al passadís (640,650), que no és cap zona.
// Passos de 31 px cada 100 ms: el servidor (MIG-04) no deixa anar més ràpid.
async function caminarAlPassadis(jugador) {
    for (let y = 864 - 31; ; y -= 31) {
        const resposta = await emitir(jugador.socket, EVENTOS.ACTUALIZAR_POSICION_JUGADOR, {
            x: 640,
            y: Math.max(y, 650),
            direccio: 'amunt',
            movent: true
        })
        if (!resposta.ok) throw new Error(`No es pot caminar: ${resposta.error}`)
        if (y <= 650) return
        await esperar(100)
    }
}

const conte = (jugador, text) => jugador.rebuts.some((m) => m.text === text)

async function provarChat() {
    const sufix = Date.now() % 10000 // noms nous a cada prova: el servidor no deixa repetir-los
    const ana = await crearJugador(`Ana${sufix}`, '#d4a017', true)
    const biel = await crearJugador(`Biel${sufix}`, '#2e86de', true)
    const dani = await crearJugador(`Dani${sufix}`, '#3c8d40', true)
    const clara = await crearJugador(`Clara${sufix}`, '#b3261e', false)

    try {
        console.log('--- PROVA DEL XAT ---')
        await caminarAlPassadis(dani)

        let r = await enviar(ana, 'general', 'Hola a tots')
        comprovar(r.ok, 'general: el servidor accepta el missatge')
        comprovar(conte(ana, 'Hola a tots') && conte(biel, 'Hola a tots'), 'general: arriba a l\'Ana i al Biel')
        comprovar(conte(dani, 'Hola a tots'), 'general: arriba al Dani, que és al casino però fora de les zones')
        comprovar(!conte(clara, 'Hola a tots'), 'general: no arriba a la Clara, que és al lobby')

        const missatge = ana.rebuts.find((m) => m.text === 'Hola a tots')
        comprovar(
            missatge && missatge.id && missatge.canal === 'general' && missatge.zona === null &&
            missatge.autor.nombre === `Ana${sufix}` && missatge.autor.color === '#d4a017' &&
            typeof missatge.hora === 'number',
            'general: el missatge porta id, canal, zona, autor i hora'
        )

        r = await enviar(ana, 'mesa', 'Qui juga?')
        comprovar(r.ok && conte(biel, 'Qui juga?'), 'mesa: arriba al Biel, que és a la mateixa zona')
        comprovar(!conte(dani, 'Qui juga?'), 'mesa: no arriba al Dani, que és al casino però en una altra zona')
        comprovar(!conte(clara, 'Qui juga?'), 'mesa: no arriba a la Clara')
        comprovar(ana.rebuts.find((m) => m.text === 'Qui juga?')?.zona === 'reception', 'mesa: porta la zona de l\'autor')

        r = await enviar(dani, 'mesa', 'Sóc al passadís')
        comprovar(!r.ok && r.error === 'No ets a cap taula.', 'mesa sense ser a cap zona: error')

        r = await enviar(clara, 'general', 'Des del lobby')
        comprovar(!r.ok && r.error === 'Has d\'estar dins del casino.', 'des del lobby: error')

        r = await enviar(ana, 'general', '   ')
        comprovar(!r.ok && r.error === 'El missatge és buit.', 'missatge buit: error')

        r = await enviar(ana, 'general', 'a'.repeat(201))
        comprovar(!r.ok && r.error === 'Màxim 200 caràcters.', 'missatge de 201 caràcters: error')

        r = await enviar(ana, 'privat', 'hola')
        comprovar(!r.ok && r.error === 'Canal no vàlid.', 'canal que no existeix: error')

        // Aquests dos els envia en Dani, perquè l'Ana no arribi al límit abans d'hora.
        await enviar(dani, 'general', 'linia 1\nlinia 2')
        comprovar(conte(biel, 'linia 1 linia 2'), 'el salt de línia es torna un espai')

        await enviar(dani, 'general', '<b>negreta</b>')
        comprovar(conte(biel, '<b>negreta</b>'), 'l\'HTML arriba tal qual (el client l\'escapa en pintar-lo)')

        // El Biel encara no ha escrit res: 5 missatges passen i el sisè no.
        const respostes = []
        for (let i = 1; i <= 6; i++) respostes.push(await enviar(biel, 'general', `ràfega ${i}`))
        comprovar(respostes.slice(0, 5).every((x) => x.ok), 'límit: els 5 primers passen')
        comprovar(!respostes[5].ok && respostes[5].error.startsWith('Massa missatges'), 'límit: el sisè dona error')
        comprovar(!conte(ana, 'ràfega 6'), 'límit: el sisè no arriba a ningú')

        console.log(errors ? `--- ${errors} ERRORS ---` : '--- TOT CORRECTE ---')
    } catch (error) {
        console.error('Error durant la prova:', error)
        errors++
    } finally {
        for (const jugador of [ana, biel, dani, clara]) jugador.socket.disconnect()
    }
    process.exit(errors ? 1 : 0)
}

provarChat()
