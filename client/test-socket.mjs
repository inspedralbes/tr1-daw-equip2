import { io } from 'socket.io-client'
import EVENTOS from './src/services/eventos.js'

const URL_SERVIDOR = 'http://localhost:3000'

// Espera un evento y devuelve los datos que recibe.
// Si tarda más de 5 segundos, muestra un error.
function esperarEvento(socket, evento) {
  return new Promise((resolve, reject) => {
    const temporizador = setTimeout(() => {
      socket.off(evento, alRecibir)
      reject(new Error(`Tiempo agotado esperando el evento: ${evento}`))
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
    socket.once('connect', () => resolve())
    socket.once('connect_error', reject)
    socket.connect()
  })
}

async function probarSocket() {
  const jugador1 = io(URL_SERVIDOR, { autoConnect: false })
  const jugador2 = io(URL_SERVIDOR, { autoConnect: false })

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

    jugador1.emit(EVENTOS.REGISTRAR_JUGADOR, {
      nombre: 'Miguel',
    })

    console.log('Lista del jugador 1:', await listaJugador1)

    // 3. Preparamos la escucha del evento de nuevo jugador.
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

    jugador2.emit(EVENTOS.REGISTRAR_JUGADOR, {
      nombre: 'Ana',
    })

    console.log('Lista del jugador 2:', await listaJugador2)
    console.log('Nuevo jugador recibido por Miguel:', await nuevoJugador)

    // 6. Comprobamos la desconexión del segundo jugador.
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
  }
}

probarSocket()