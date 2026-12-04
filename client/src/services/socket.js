// Servicio único de Socket.IO (JAN-04).
//
// Es el ÚNICO archivo que habla con el servidor. Los componentes no usan el socket:
// llaman a las acciones de los stores, y este servicio pasa a los stores lo que llega del servidor.
import { io } from 'socket.io-client'
import EVENTOS from './eventos'
import { URL_SERVIDOR } from './config'
import { useJugadoresStore } from '@/stores/jugadores'
import { useChatStore } from '@/stores/chat'

// autoConnect: false → no se conecta al cargar la página, solo cuando el jugador entra.
export const socket = io(URL_SERVIDOR, { autoConnect: false })

let escuchasRegistradas = false

// Conecta cada evento del servidor con la acción del store que le corresponde.
// Solo se hace una vez: si se registrara dos veces, cada evento se procesaría dos veces.
function registrarEscuchas() {
  if (escuchasRegistradas) return
  escuchasRegistradas = true

  const jugadores = useJugadoresStore()

  socket.on(EVENTOS.LISTA_JUGADORES, (lista) => jugadores.establecerLista(lista))
  socket.on(EVENTOS.JUGADOR_CONECTADO, (jugador) => jugadores.agregar(jugador))
  socket.on(EVENTOS.JUGADOR_DESCONECTADO, (id) => jugadores.eliminar(id))
  
  socket.on(EVENTOS.JUGADOR_ACTUALIZADO, (jugador) => {
    jugadores.actualizar(jugador.id, jugador)
  })

  // Recibimos las posiciones agrupadas de los jugadores.
  socket.on(EVENTOS.POSICIONES_JUGADORES, (posiciones) => {
    jugadores.actualizarPosiciones(posiciones)
  })

  // Chat (JAN-07): cada mensaje que reparte el servidor va al store.
  const chat = useChatStore()
  socket.on(EVENTOS.MENSAJE_CHAT, (mensaje) => chat.agregar(mensaje))

}

// Abre la conexión. Devuelve una promesa con el id del socket cuando ya está conectado,
// o con un error si el servidor no responde.
// El token (JAN-08) viaja en el handshake: así el servidor sabe qué cuenta es este socket.
export function conectar(token = null) {
  registrarEscuchas()
  socket.auth = token ? { token } : {}

  if (socket.connected) return Promise.resolve(socket.id)

  return new Promise((resolve, reject) => {
    function alConectar() {
      limpiar()
      resolve(socket.id)
    }
    function alFallar(error) {
      limpiar()
      socket.disconnect() // sin esto, Socket.IO seguiría reintentando para siempre
      reject(error)
    }
    function limpiar() {
      socket.off('connect', alConectar)
      socket.off('connect_error', alFallar)
    }

    socket.on('connect', alConectar)
    socket.on('connect_error', alFallar)
    socket.connect()
  })
}

// Cierra la conexión y vacía la lista de jugadores y el chat.
export function desconectar() {
  socket.disconnect()
  useJugadoresStore().vaciar()
  useChatStore().vaciar()

  clearTimeout(temporizadorMovimiento)
  temporizadorMovimiento = null
  ultimaPosicion = null
}

// Envía un evento al servidor. Usar siempre las constantes de EVENTOS.
export function emitir(evento, datos) {
  socket.emit(evento, datos)
}

// Envía un evento y espera la respuesta del servidor (ACK).
// Si el servidor no responde dentro del tiempo establecido,
// la promesa se rechaza con un error.
export function emitirConRespuesta(evento, datos, esperaMs = 5000) {
  return new Promise((resolve, reject) => {
    socket.timeout(esperaMs).emit(evento, datos, (error, respuesta) => {
      if (error) reject(error)
      else resolve(respuesta)
    })
  })
}

// Solicita al servidor cambiar el estado del jugador y espera su confirmación.
export function actualizarEstado(estado) {
  return emitirConRespuesta(EVENTOS.ACTUALIZAR_ESTADO_JUGADOR, { estado })
}

// Envía un mensaje al chat y espera la confirmación del servidor (JAN-07).
// canal: 'general' (todo el casino) o 'mesa' (los de mi zona). La zona la decide el servidor.
export function enviarMensaje(canal, texto) {
  return emitirConRespuesta(EVENTOS.ENVIAR_MENSAJE, { canal, text: texto })
}

let ultimaPosicion = null
let temporizadorMovimiento = null

// Enviamos la posición del jugador .
export function actualizarPosicion(posicion) {
    ultimaPosicion = posicion

    if (temporizadorMovimiento !== null) return

    temporizadorMovimiento = setTimeout(() => {
        if (socket.connected) {
            emitir(EVENTOS.ACTUALIZAR_POSICION_JUGADOR, ultimaPosicion)
        }

        temporizadorMovimiento = null
    }, 100)
}

// Enviar l'estat de la videotrucada al servidor.
export function actualizarEstadoLlamada(datos) {
  emitir(EVENTOS.ACTUALIZAR_ESTADO_LLAMADA, datos)
}