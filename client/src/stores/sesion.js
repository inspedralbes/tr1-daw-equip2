import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { socket, conectar, desconectar, emitirConRespuesta } from '@/services/socket'
import EVENTOS from '@/services/eventos'

// Store de sesión: quién soy yo.
export const useSesionStore = defineStore('sesion', () => {
  // ── Estado ──
  const id = ref(null) // id del socket: el servidor identifica al jugador con él
  const nombre = ref('')
  const avatar = ref(null)
  const color = ref(null)
  const token = ref(null) // sprint 2: login
  const saldo = ref(0) // sprint 3: fichas (ficticias)
  const conectado = ref(false)
  const error = ref(null)

  // ── Getters ──
  const haEntrado = computed(() => conectado.value && nombre.value !== '')

  // Si se cae la conexión (servidor reiniciado, wifi...), la sesión lo refleja.
  socket.on('disconnect', () => {
    conectado.value = false
  })

  // ── Acciones ──

  // Conecta con el servidor y registra al jugador (JAN-02).
  // Si algo falla, deja el mensaje en `error` y lanza el error para que la vista no navegue.
  async function entrar(datos) {
    error.value = null
    try {
      id.value = await conectar()
    } catch (e) {
      error.value = "No s'ha pogut connectar amb el servidor."
      throw e
    }

    let respuesta
    try {
      respuesta = await emitirConRespuesta(EVENTOS.REGISTRAR_JUGADOR, {
        nombre: datos.nombre,
        avatar: datos.avatar,
        color: datos.color,
      })
    } catch (e) {
      desconectar()
      error.value = 'El servidor no respon. Torna-ho a provar.'
      throw e
    }

    // El servidor ha rechazado el registro (nombre repetido, demasiado corto...).
    // Se desconecta para que el siguiente intento empiece de cero.
    if (!respuesta?.ok) {
      desconectar()
      error.value = respuesta?.error ?? "No s'ha pogut entrar."
      throw new Error(error.value)
    }

    nombre.value = datos.nombre.trim()
    avatar.value = datos.avatar
    color.value = datos.color
    conectado.value = true
  }

  function salir() {
    desconectar()
    id.value = null
    nombre.value = ''
    avatar.value = null
    color.value = null
    token.value = null
    saldo.value = 0
    conectado.value = false
    error.value = null
  }

  return { id, nombre, avatar, color, token, saldo, conectado, error, haEntrado, entrar, salir }
})
