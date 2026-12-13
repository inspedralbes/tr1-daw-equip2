import { ref, computed } from 'vue'
import { defineStore } from 'pinia'

// Store de llamada: estado de la videollamada en la que estoy (sprint 2, con Jordi).
// Aquí solo va el estado que pinta la interfaz. Los MediaStream y las conexiones
// WebRTC NO se guardan en Pinia: son objetos del navegador que no deben ser reactivos.
export const useLlamadaStore = defineStore('llamada', () => {
  // ── Estado ──
  const zona = ref(null) // p. ej. 'ruleta', 'bar'... null = no estoy en ninguna llamada
  const salaProximitat = ref(null)
  const participantes = ref([]) // ids de los jugadores de la llamada (sin contarme a mí)
  const microActivo = ref(true)
  const camaraActiva = ref(true)

  // ── Getters ──
  const enLlamada = computed(() => zona.value !== null)
  const numParticipantes = computed(() => participantes.value.length)

  // ── Acciones ──
  function unirse(nuevaZona, ids = []) {
    zona.value = nuevaZona
    participantes.value = [...ids]
  }

  function agregarParticipante(id) {
    if (!participantes.value.includes(id)) participantes.value.push(id)
  }

  function quitarParticipante(id) {
    participantes.value = participantes.value.filter((p) => p !== id)
  }

  function alternarMicro() {
    microActivo.value = !microActivo.value
  }

  function alternarCamara() {
    camaraActiva.value = !camaraActiva.value
  }

  function salir() {
    zona.value = null
    participantes.value = []
  }

  return {
    zona,
    salaProximitat,
    participantes,
    microActivo,
    camaraActiva,
    enLlamada,
    numParticipantes,
    unirse,
    agregarParticipante,
    quitarParticipante,
    alternarMicro,
    alternarCamara,
    salir,
  }
})
