import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { socket, conectar, desconectar, emitir } from '@/services/socket'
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

  // Conecta con el servidor y registra al jugador. La usará la vista de Entrada (JAN-02).
  async function entrar(datos) {
    error.value = null
    try {
      id.value = await conectar()
      nombre.value = datos.nombre
      avatar.value = datos.avatar
      color.value = datos.color
      conectado.value = true
      emitir(EVENTOS.REGISTRAR_JUGADOR, {
        nombre: nombre.value,
        avatar: avatar.value,
        color: color.value,
      })
    } catch (e) {
      error.value = 'No se ha podido conectar con el servidor'
      throw e
    }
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
