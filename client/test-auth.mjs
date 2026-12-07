/* global process */
// Prova del login (MIG-07): les rutes /api/auth/* i el middleware del Socket.IO.
//
//   docker compose up            (el servidor i la BD, amb les dades de prova)
//   cd client && node test-auth.mjs
//
// Si es passa JWT_SECRET (el mateix que el servidor), també es prova un token caducat.
import { createRequire } from 'node:module'
import { io } from 'socket.io-client'
import EVENTOS from './src/services/eventos.js'
import { URL_SERVIDOR, CONTRASENYA_PROVA, nomUnic } from './test-comptes.mjs'

const require = createRequire(import.meta.url)
const jwt = require('jsonwebtoken')

let errors = 0
function comprovar(condicio, descripcio) {
    console.log(`${condicio ? 'OK   ' : 'ERROR'} ${descripcio}`)
    if (!condicio) errors++
}

// Fa una petició a l'API i retorna { estat, dades }.
async function api(ruta, { metode = 'GET', cos, token, cosCru } = {}) {
    const opcions = { method: metode, headers: {} }
    if (token) opcions.headers.Authorization = `Bearer ${token}`
    // El cos només s'afegeix si n'hi ha: una petició GET no en pot portar.
    const text = cosCru ?? (cos !== undefined ? JSON.stringify(cos) : undefined)
    if (text !== undefined) {
        opcions.headers['Content-Type'] = 'application/json'
        opcions.body = text
    }
    const resposta = await fetch(`${URL_SERVIDOR}${ruta}`, opcions)
    return { estat: resposta.status, dades: await resposta.json().catch(() => ({})) }
}

// Intenta connectar un socket. Retorna 'connectat' o el missatge de l'error.
function connectar(auth) {
    return new Promise((resolve) => {
        const socket = io(URL_SERVIDOR, { autoConnect: false, auth, reconnection: false })
        socket.once('connect', () => resolve({ socket, resultat: 'connectat' }))
        socket.once('connect_error', (error) => {
            socket.disconnect()
            resolve({ socket, resultat: error.message })
        })
        socket.connect()
    })
}

async function provar() {
    const nom = nomUnic('Prova')

    console.log('--- REGISTRE ---')
    let r = await api('/api/auth/registre', { metode: 'POST', cos: { nom, contrasenya: CONTRASENYA_PROVA } })
    comprovar(r.estat === 201 && typeof r.dades.token === 'string', 'registre: 201 i un token')
    comprovar(r.dades.usuari?.nom === nom && r.dades.usuari.saldo === 1000 && r.dades.usuari.foto === null,
        'registre: l\'usuari té el nom, 1000 fitxes i cap foto')
    comprovar(!JSON.stringify(r.dades).includes('contrasenya'), 'registre: la resposta no porta la contrasenya ni el hash')
    const token = r.dades.token

    r = await api('/api/auth/registre', { metode: 'POST', cos: { nom: nom.toUpperCase(), contrasenya: CONTRASENYA_PROVA } })
    comprovar(r.estat === 409 && r.dades.codigo === 'USUARI_EXISTENT', 'el mateix nom en majúscules: 409 USUARI_EXISTENT')

    const invalides = [
        [{ nom: 'a', contrasenya: CONTRASENYA_PROVA }, 'nom d\'1 caràcter'],
        [{ nom: 'a'.repeat(21), contrasenya: CONTRASENYA_PROVA }, 'nom de 21 caràcters'],
        [{ nom: nomUnic('Curta'), contrasenya: '1234567' }, 'contrasenya de 7 caràcters'],
        [{ nom: nomUnic('Llarga'), contrasenya: 'a'.repeat(73) }, 'contrasenya de 73 caràcters'],
        [{ nom: nomUnic('Sense') }, 'sense contrasenya']
    ]
    for (const [cos, descripcio] of invalides) {
        r = await api('/api/auth/registre', { metode: 'POST', cos })
        comprovar(r.estat === 400 && r.dades.codigo === 'DADES_INVALIDES', `${descripcio}: 400 DADES_INVALIDES`)
    }
    r = await api('/api/auth/registre', { metode: 'POST', cosCru: '{ això no és json' })
    comprovar(r.estat === 400 && r.dades.codigo === 'DADES_INVALIDES', 'JSON mal format: 400 DADES_INVALIDES (no una pàgina d\'error)')

    console.log('--- INICI DE SESSIÓ ---')
    r = await api('/api/auth/login', { metode: 'POST', cos: { nom, contrasenya: CONTRASENYA_PROVA } })
    comprovar(r.estat === 200 && typeof r.dades.token === 'string' && r.dades.usuari?.nom === nom, 'login del compte nou: 200 i un token')

    r = await api('/api/auth/login', { metode: 'POST', cos: { nom: 'anna', contrasenya: 'Prova1234' } })
    comprovar(r.estat === 200 && r.dades.usuari?.nom === 'anna', 'login de l\'usuari de prova anna (02-dades-prova.sql, hash de bcrypt d\'en Jordi)')

    const dolenta = await api('/api/auth/login', { metode: 'POST', cos: { nom, contrasenya: 'Equivocada1' } })
    const inexistent = await api('/api/auth/login', { metode: 'POST', cos: { nom: nomUnic('Ningu'), contrasenya: CONTRASENYA_PROVA } })
    comprovar(dolenta.estat === 401 && dolenta.dades.codigo === 'CREDENCIALS_INCORRECTES', 'contrasenya equivocada: 401 CREDENCIALS_INCORRECTES')
    comprovar(inexistent.estat === 401 && inexistent.dades.error === dolenta.dades.error,
        'nom que no existeix: el mateix error (no es pot saber qui està registrat)')

    console.log('--- USUARI ACTUAL ---')
    r = await api('/api/auth/jo', { token })
    comprovar(r.estat === 200 && r.dades.usuari?.nom === nom && r.dades.usuari.saldo === 1000, '/api/auth/jo amb el token: l\'usuari')
    r = await api('/api/auth/jo')
    comprovar(r.estat === 401 && r.dades.codigo === 'TOKEN_INVALID', 'sense token: 401 TOKEN_INVALID')
    r = await api('/api/auth/jo', { token: 'no.es.un.token' })
    comprovar(r.estat === 401 && r.dades.codigo === 'TOKEN_INVALID', 'token inventat: 401 TOKEN_INVALID')
    const falsificat = jwt.sign({ sub: '1', nom: 'anna' }, 'un-altre-secret', { expiresIn: '1h' })
    r = await api('/api/auth/jo', { token: falsificat })
    comprovar(r.estat === 401, 'token signat amb un altre secret (falsificat): 401')
    if (process.env.JWT_SECRET) {
        const caducat = jwt.sign({ sub: String(1), nom: 'anna' }, process.env.JWT_SECRET, { expiresIn: -10 })
        r = await api('/api/auth/jo', { token: caducat })
        comprovar(r.estat === 401, 'token caducat: 401')
    }

    console.log('--- SOCKET.IO ---')
    let c = await connectar({})
    comprovar(c.resultat === 'TOKEN_INVALID', 'socket sense token: rebutjat (TOKEN_INVALID)')
    c = await connectar({ token: falsificat })
    comprovar(c.resultat === 'TOKEN_INVALID', 'socket amb un token falsificat: rebutjat')

    c = await connectar({ token })
    comprovar(c.resultat === 'connectat', 'socket amb el token: connectat')
    const socket = c.socket
    const llista = new Promise((resolve) => socket.once(EVENTOS.LISTA_JUGADORES, resolve))
    r = await socket.timeout(5000).emitWithAck(EVENTOS.REGISTRAR_JUGADOR, { nombre: 'Impostor', avatar: 'avatar-1', color: '#d4a017' })
    const jugadors = await llista
    comprovar(r.ok && jugadors.some((j) => j.nombre === nom) && !jugadors.some((j) => j.nombre === 'Impostor'),
        'el jugador es diu com el compte, encara que el client enviï un altre nom')

    const segona = await connectar({ token })
    r = await segona.socket.timeout(5000).emitWithAck(EVENTOS.REGISTRAR_JUGADOR, { avatar: 'avatar-1', color: '#d4a017' })
    comprovar(!r.ok && r.error === 'Ja ets dins del casino en una altra pestanya.', 'el mateix compte en una segona pestanya: error')

    socket.disconnect()
    segona.socket.disconnect()
}

try {
    await provar()
} catch (error) {
    console.error('Error durant la prova:', error)
    errors++
}
console.log(errors ? `--- ${errors} ERRORS ---` : '--- TOT CORRECTE ---')
process.exit(errors ? 1 : 0)
