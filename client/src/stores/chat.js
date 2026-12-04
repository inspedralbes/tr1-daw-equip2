import { ref, computed } from 'vue'
import { defineStore } from 'pinia'

// Store del chat (JAN-07): los mensajes que han llegado, separados por canal.
// Cada mensaje: { id, canal, zona, autor: { id, nombre, color }, text, hora }
//   canal: 'general' (todo el casino) o 'mesa' (solo los de mi zona)
//   hora: milisegundos (Date.now() en el servidor)

const MAXIMO = 100 // mensajes que se guardan por canal: si no, la lista crecería sin límite
export const CANALES = ['general', 'mesa']

export const useChatStore = defineStore('chat', () => {
  // ── Estado ──
  const mensajes = ref({ general: [], mesa: [] })
  const canalActivo = ref('general')
  const sinLeer = ref({ general: 0, mesa: 0 })

  // ── Getters ──
  const mensajesActivos = computed(() => mensajes.value[canalActivo.value])
  const totalSinLeer = computed(() => sinLeer.value.general + sinLeer.value.mesa)

  // ── Acciones ──

  // Añade un mensaje que llega del servidor. Si no es del canal que se está mirando,
  // cuenta como no leído.
  function agregar(mensaje) {
    const lista = mensajes.value[mensaje.canal]
    if (!lista) return // canal desconocido: se ignora
    // El mismo id dos veces (p. ej. al reconectar) no se repite.
    if (lista.some((m) => m.id === mensaje.id)) return
    lista.push(mensaje)
    if (lista.length > MAXIMO) lista.splice(0, lista.length - MAXIMO)
    if (mensaje.canal !== canalActivo.value) sinLeer.value[mensaje.canal]++
  }

  function cambiarCanal(canal) {
    if (!CANALES.includes(canal)) return
    canalActivo.value = canal
    sinLeer.value[canal] = 0
  }

  // Al cambiar de mesa, la conversación de la anterior ya no es la tuya.
  function vaciarMesa() {
    mensajes.value.mesa = []
    sinLeer.value.mesa = 0
  }

  function vaciar() {
    mensajes.value = { general: [], mesa: [] }
    sinLeer.value = { general: 0, mesa: 0 }
    canalActivo.value = 'general'
  }

  return {
    mensajes,
    canalActivo,
    sinLeer,
    mensajesActivos,
    totalSinLeer,
    agregar,
    cambiarCanal,
    vaciarMesa,
    vaciar,
  }
})
