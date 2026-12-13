import { computed, watch, onUnmounted } from 'vue'
import { useSesionStore } from '@/stores/sesion'
import { useJugadoresStore } from '@/stores/jugadores'
import { useLlamadaStore } from '@/stores/llamada'
import { useConexionStore } from '@/stores/conexion'
import { useSalaVideo } from '@/composables/useSalaVideo'
import { socket, actualizarEstadoLlamada } from '@/services/socket'
import { obtenirIceServers } from '@/services/turn'

export function useVideoZona() {
  const sesion = useSesionStore()
  const jugadores = useJugadoresStore()
  const llamada = useLlamadaStore()
  const conexion = useConexionStore()
  const video = useSalaVideo(socket, {
    carregarIceServers: () => obtenirIceServers(sesion.token),
  })
  const zonaActual = computed(() => {
    const jugador = jugadores.buscar(sesion.id)

    if (!jugador) {
      return null
    }

    return jugador.zona
  })

  // La sala del bar pot arribar abans que el lot de posicions.
  const salaActual = computed(() => {
    const zona = zonaActual.value
    if (zona === 'bar') return llamada.salaProximitat
    if (zona === 'roulette' || zona === 'blackjack') return zona
    return null
  })

  // MIG-10 pot recuperar la mateixa taula amb un altre identificador.
  // Si ja havíem penjat manualment, no tornem a entrar a la taula.
  let recuperarTrucada = false
  watch([salaActual, () => conexion.estado], ([sala, estat], [anterior]) => {
    if (estat !== 'conectada') {
      if (video.dins.value) recuperarTrucada = true
      video.sortir()
      llamada.salir()
      return
    }
    if (sala === anterior && !recuperarTrucada) return
    recuperarTrucada = false
    video.sortir()
    llamada.salir()
    if (sala) {
      llamada.unirse(zonaActual.value)
      video.unirse(sala, sesion.nombre)
    }
  }, { immediate: true })

  // Actualitzar els participants de la trucada
  watch(video.remots, (participantes) => {
    llamada.participantes = participantes.map(p => p.id)
  }, { deep: true })

  // Netejar el store quan es tanca la trucada
  watch(video.dins, (dins) => {
    if (!dins) {
      llamada.salir()
    }
  })

  // Activar o desactivar el micròfon
  watch(() => llamada.microActivo, (activo) => {
    if (video.local.value) {
      video.local.value.getAudioTracks().forEach(pista => {
        pista.enabled = activo
      })
    }
  })

  // Activar o desactivar la càmera
  watch(() => llamada.camaraActiva, (activa) => {
    if (video.local.value) {
      video.local.value.getVideoTracks().forEach(pista => {
        pista.enabled = activa
      })
    }
  })

  // Aplicar les preferències quan s'inicia la trucada
  watch(video.local, (stream) => {
    if (stream) {
      stream.getAudioTracks().forEach(pista => {
        pista.enabled = llamada.microActivo
      })

      stream.getVideoTracks().forEach(pista => {
        pista.enabled = llamada.camaraActiva
      })
    }
  })

  // Informar el servidor de l'estat real de la trucada
  function enviarEstadoLlamada() {
    if (!socket.connected) return
    const stream = video.local.value
    const enLlamada = video.confirmada.value

    const tieneMicro = stream && stream.getAudioTracks().length > 0
    const tieneCamara = stream && stream.getVideoTracks().length > 0

    actualizarEstadoLlamada({
      enLlamada: enLlamada,
      microActivo: enLlamada && !!tieneMicro && llamada.microActivo,
      camaraActiva: enLlamada && !!tieneCamara && llamada.camaraActiva,
    })
  }

  // Enviar l'estat quan es produeix algun canvi
  watch(
    () => [
      video.confirmada.value,
      video.local.value,
      llamada.microActivo,
      llamada.camaraActiva,
    ],
    enviarEstadoLlamada,
  )

  // Netejar l'estat quan sortim del casino
  onUnmounted(() => {
    llamada.salir()

    actualizarEstadoLlamada({
      enLlamada: false,
      microActivo: false,
      camaraActiva: false,
    })
  })

  return video
}
