import { ref, computed } from 'vue'
import { defineStore } from 'pinia'

// Store de la visita (JAN-10): lo que ha pasado desde que entras al casino hasta que sales.
// Lo apunta el propio cliente mientras juegas. Sirve para el resumen mientras JOR-08 no
// guarde las visitas en la base de datos (y después, para enseñarlo al momento).
export const useVisitaStore = defineStore('visita', () => {
  // ── Estado ──
  const entrada = ref(null) // ms (Date.now()) al entrar al casino
  const salida = ref(null) // ms al salir; null = sigues dentro
  const saldoInicial = ref(0)
  const saldoFinal = ref(0)
  const companeros = ref({}) // { idSocket: nombre } de quien ha estado en llamada contigo
  const partidas = ref({ ruleta: 0, escurabutxaques: 0 })

  // ── Getters ──
  const hayVisita = computed(() => entrada.value !== null)
  const minutos = computed(() => {
    if (!entrada.value) return 0
    const fin = salida.value ?? Date.now()
    return Math.max(0, Math.round((fin - entrada.value) / 60000))
  })
  const balance = computed(() => saldoFinal.value - saldoInicial.value)
  const listaCompaneros = computed(() =>
    Object.values(companeros.value).sort((a, b) => a.localeCompare(b, 'ca')),
  )
  const totalPartidas = computed(() => partidas.value.ruleta + partidas.value.escurabutxaques)

  // ── Acciones ──

  // Al entrar al casino: empieza una visita nueva (la anterior se olvida).
  function iniciar(saldo) {
    entrada.value = Date.now()
    salida.value = null
    saldoInicial.value = saldo
    saldoFinal.value = saldo
    companeros.value = {}
    partidas.value = { ruleta: 0, escurabutxaques: 0 }
  }

  // Alguien ha estado contigo en una llamada (se apunta una sola vez).
  function agregarCompanero(id, nombre) {
    if (!hayVisita.value || !nombre) return
    companeros.value[id] = nombre
  }

  // juego: 'ruleta' | 'escurabutxaques'
  function partidaJugada(juego) {
    if (!hayVisita.value || !(juego in partidas.value)) return
    partidas.value[juego]++
  }

  // Al salir del casino.
  function terminar(saldo) {
    if (!hayVisita.value) return
    salida.value = Date.now()
    saldoFinal.value = saldo
  }

  function olvidar() {
    entrada.value = null
    salida.value = null
    companeros.value = {}
    partidas.value = { ruleta: 0, escurabutxaques: 0 }
  }

  return {
    entrada,
    salida,
    saldoInicial,
    saldoFinal,
    companeros,
    partidas,
    hayVisita,
    minutos,
    balance,
    listaCompaneros,
    totalPartidas,
    iniciar,
    agregarCompanero,
    partidaJugada,
    terminar,
    olvidar,
  }
})
