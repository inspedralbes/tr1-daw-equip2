import { markRaw, onUnmounted, ref, shallowRef } from 'vue'

// Previsualización de la cámara y el micrófono antes de entrar (JAN-05).
//
// Uso:
//   const { stream, estado, error, nivelMicro, activar, parar } = usePrevisualizacion()
//
// - El permiso solo se pide cuando el usuario pulsa el botón (activar), nunca al cargar.
// - Al salir de la vista (onUnmounted) se apaga todo: la cámara queda libre para la
//   videollamada de Jordi (useSalaVideo), que la vuelve a abrir dentro del casino.
// - El MediaStream NO va a Pinia: es un objeto del navegador, no un dato.

// Errores de getUserMedia → mensaje para el usuario.
const MENSAJES = {
  NotAllowedError:
    "Has denegat el permís. Pots tornar-lo a donar a la icona del cadenat de la barra d'adreces.",
  NotFoundError: "No s'ha trobat cap càmera ni micròfon.",
  NotReadableError: 'Una altra aplicació o pestanya està fent servir la càmera o el micròfon.',
}

export function usePrevisualizacion() {
  const stream = shallowRef(null) // MediaStream o null
  const estado = ref('inactivo') // 'inactivo' | 'pidiendo' | 'activo' | 'error'
  const error = ref('')
  const tieneVideo = ref(false)
  const tieneAudio = ref(false)
  const nivelMicro = ref(0) // de 0 a 1

  // Para medir el volumen del micro (no son reactivos: Vue no tiene que vigilarlos).
  let audioCtx = null
  let frame = 0

  async function activar() {
    if (estado.value === 'pidiendo' || estado.value === 'activo') return

    // Sin HTTPS (o fuera de localhost) el navegador no da acceso a la cámara.
    if (!navigator.mediaDevices?.getUserMedia) {
      estado.value = 'error'
      error.value = 'El navegador no deixa fer servir la càmera en aquesta pàgina (cal HTTPS).'
      return
    }

    estado.value = 'pidiendo'
    error.value = ''

    // Primero cámara y micro; si falla, solo micro; si falla, solo cámara.
    // Si el usuario deniega el permiso no se insiste.
    let nuevo = null
    let ultimoError = null
    for (const restricciones of [{ video: true, audio: true }, { audio: true }, { video: true }]) {
      try {
        nuevo = await navigator.mediaDevices.getUserMedia(restricciones)
        break
      } catch (e) {
        ultimoError = e
        if (e.name === 'NotAllowedError') break
      }
    }

    // Si mientras esperábamos el permiso se ha llamado a parar() (p. ej. al cambiar de
    // página), el stream que acaba de llegar se apaga y no se usa.
    if (estado.value !== 'pidiendo') {
      nuevo?.getTracks().forEach((pista) => pista.stop())
      return
    }

    if (!nuevo) {
      estado.value = 'error'
      error.value = MENSAJES[ultimoError?.name] ?? "No s'ha pogut obrir la càmera ni el micròfon."
      return
    }

    // markRaw: Vue no debe envolver el MediaStream en un proxy (srcObject lo rechazaría).
    stream.value = markRaw(nuevo)
    tieneVideo.value = nuevo.getVideoTracks().length > 0
    tieneAudio.value = nuevo.getAudioTracks().length > 0
    estado.value = 'activo'
    if (tieneAudio.value) medirMicro(nuevo)
  }

  // Analiza el audio del micro ~60 veces por segundo y guarda el volumen en nivelMicro.
  // No se conecta a los altavoces: no se oye nada, solo se mide.
  function medirMicro(origen) {
    audioCtx = new AudioContext()
    const analizador = audioCtx.createAnalyser()
    analizador.fftSize = 256
    audioCtx.createMediaStreamSource(origen).connect(analizador)
    const muestras = new Uint8Array(analizador.fftSize)

    const medir = () => {
      analizador.getByteTimeDomainData(muestras) // valores de 0 a 255; 128 = silencio
      let suma = 0
      for (const m of muestras) {
        const v = (m - 128) / 128
        suma += v * v
      }
      // Raíz cuadrática media (RMS), multiplicada para que hablar normal llene la barra.
      nivelMicro.value = Math.min(1, Math.sqrt(suma / muestras.length) * 4)
      frame = requestAnimationFrame(medir)
    }
    medir()
  }

  function parar() {
    cancelAnimationFrame(frame)
    audioCtx?.close()
    audioCtx = null
    // stop() apaga la cámara de verdad (se apaga la luz) y libera el dispositivo.
    stream.value?.getTracks().forEach((pista) => pista.stop())
    stream.value = null
    tieneVideo.value = false
    tieneAudio.value = false
    nivelMicro.value = 0
    estado.value = 'inactivo'
  }

  onUnmounted(parar)

  return { stream, estado, error, tieneVideo, tieneAudio, nivelMicro, activar, parar }
}
