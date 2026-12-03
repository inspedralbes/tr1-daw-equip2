import { ref, computed } from 'vue'
import { defineStore } from 'pinia'

// Store de jugadores: quién más hay conectado.
// Cada jugador: { id, nombre, avatar, color, estado }  (estado: 'lobby' | 'casino')
export const useJugadoresStore = defineStore('jugadores', () => {
  // ── Estado ──
  // Objeto indexado por id: buscar, actualizar y borrar un jugador es directo.
  const porId = ref({})

  // ── Getters ──
  const lista = computed(() => Object.values(porId.value))
  const total = computed(() => lista.value.length)
  const enCasino = computed(() => lista.value.filter((j) => j.estado === 'casino'))

  function buscar(id) {
    return porId.value[id] ?? null
  }

  // ── Acciones ── (las llama el servicio de socket cuando llega un evento)

  // Sustituye toda la lista (evento listaJugadores, al entrar).
  function establecerLista(jugadores) {
    porId.value = Object.fromEntries(jugadores.map((j) => [j.id, { estado: 'lobby', ...j }]))
  }

  // Añade a un jugador que acaba de entrar (evento jugadorConectado).
  function agregar(jugador) {
    porId.value[jugador.id] = { estado: 'lobby', ...jugador }
  }

  // Cambia algunos datos de un jugador (p. ej. su estado al entrar al casino).
  function actualizar(id, cambios) {
    if (porId.value[id]) Object.assign(porId.value[id], cambios)
  }

  // Actualiza las posiciones de varios jugadores recibidas del servidor.
  function actualizarPosiciones(posiciones) {
    posiciones.forEach((posicion) => {
      actualizar(posicion.id, {
        x: posicion.x,
        y: posicion.y,
        zona: posicion.zona,
      })
    })
  }


  // Quita a un jugador que se ha ido (evento jugadorDesconectado).
  function eliminar(id) {
    delete porId.value[id]
  }

  function vaciar() {
    porId.value = {}
  }

  return {
    porId,
    lista,
    total,
    enCasino,
    buscar,
    establecerLista,
    agregar,
    actualizar,
    actualizarPosiciones,
    eliminar,
    vaciar,
  }
})
