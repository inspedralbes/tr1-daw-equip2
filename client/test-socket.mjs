import { io } from 'socket.io-client'
import EVENTOS from './src/services/eventos.js'
import { URL_SERVIDOR, crearCompte } from './test-comptes.mjs'

// Espera un evento y devuelve los datos recibidos.
function esperarEvento(socket, evento) {
    return new Promise((resolve, reject) => {
        const temporizador = setTimeout(() => {
            socket.off(evento, alRecibir)
            reject(new Error(`Tiempo agotado esperando: ${evento}`))
        }, 5000)

        function alRecibir(datos) {
            clearTimeout(temporizador)
            resolve(datos)
        }

        socket.once(evento, alRecibir)
    })
}

// Conecta un cliente al servidor.
function conectar(socket) {
    return new Promise((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
    })
}

// Registra un jugador y espera la respuesta del servidor.
function registrarJugador(socket, datos) {
    return new Promise((resolve, reject) => {
        socket.timeout(5000).emit(
            EVENTOS.REGISTRAR_JUGADOR,
            datos,
            (error, respuesta) => {
                if (error) {
                    reject(new Error('El servidor no respondió al registro'))
                } else {
                    resolve(respuesta)
                }
            }
        )
    })
}

async function probarSocket() {
    // Des de MIG-07 cada jugador necessita un compte. El nom del jugador és el del compte.
    // El jugador 3 fa servir el compte del 1: és com intentar entrar dues vegades amb el mateix nom.
    const compte1 = await crearCompte('Miguel')
    const compte2 = await crearCompte('Ana')
    const jugador1 = io(URL_SERVIDOR, { autoConnect: false, auth: { token: compte1.token } })
    const jugador2 = io(URL_SERVIDOR, { autoConnect: false, auth: { token: compte2.token } })
    const jugador3 = io(URL_SERVIDOR, { autoConnect: false, auth: { token: compte1.token } })

    try {
        console.log('--- PRUEBA DE SOCKET.IO ---')

        // 1. Conectamos al primer jugador.
        await conectar(jugador1)
        console.log('Jugador 1 conectado:', jugador1.id)

        // 2. Registramos al primer jugador.
        const listaJugador1 = esperarEvento(
            jugador1,
            EVENTOS.LISTA_JUGADORES
        )

        const respuesta1 = await registrarJugador(jugador1, {
            nombre: 'Miguel',
            avatar: 'avatar-1',
            color: '#d4a017'
        })

        console.log('Respuesta del registro 1:', respuesta1)

        if (!respuesta1.ok) {
            throw new Error(respuesta1.error)
        }

        console.log('Lista del jugador 1:', await listaJugador1)

        // 3. Preparamos la escucha de un nuevo jugador.
        const nuevoJugador = esperarEvento(
            jugador1,
            EVENTOS.JUGADOR_CONECTADO
        )

        // 4. Conectamos al segundo jugador.
        await conectar(jugador2)
        console.log('Jugador 2 conectado:', jugador2.id)

        // 5. Registramos al segundo jugador.
        const listaJugador2 = esperarEvento(
            jugador2,
            EVENTOS.LISTA_JUGADORES
        )

        const respuesta2 = await registrarJugador(jugador2, {
            nombre: 'Ana',
            avatar: 'avatar-2',
            color: '#2e86de'
        })

        console.log('Respuesta del registro 2:', respuesta2)

        if (!respuesta2.ok) {
            throw new Error(respuesta2.error)
        }

        console.log('Lista del jugador 2:', await listaJugador2)
        console.log('Nuevo jugador recibido por Miguel:', await nuevoJugador)

        // 6. Comprobamos que no se permitan nombres duplicados.
        await conectar(jugador3)
        console.log('Jugador 3 conectado:', jugador3.id)

        const respuestaDuplicado = await registrarJugador(jugador3, {
            nombre: 'miguel',
            avatar: 'avatar-3',
            color: '#b3261e'
        })

        console.log('Respuesta del nombre duplicado:', respuestaDuplicado)

        if (respuestaDuplicado.ok) {
            throw new Error('El servidor ha permitido un nombre duplicado')
        }

        console.log('Correcto: el servidor ha rechazado el nombre duplicado.')

        // 7. Comprobamos la desconexión del segundo jugador.
        const jugadorDesconectado = esperarEvento(
            jugador1,
            EVENTOS.JUGADOR_DESCONECTADO
        )

        jugador2.disconnect()

        console.log(
            'Jugador desconectado recibido por Miguel:',
            await jugadorDesconectado
        )

        console.log('--- TODAS LAS PRUEBAS HAN TERMINADO ---')

    } catch (error) {
        console.error('Error durante la prueba:', error)

    } finally {
        jugador1.disconnect()
        jugador2.disconnect()
        jugador3.disconnect()
    }
}

probarSocket()