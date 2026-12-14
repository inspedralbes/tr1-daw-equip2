import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { useSesionStore } from '@/stores/sesion'
import { useVisitaStore } from '@/stores/visita'
import { eventBus } from '@/services/eventBus'

// Store de la ruleta (JAN-09): el estado de la ronda de MI mesa.
// Lo rellena services/ruleta.js con lo que manda el servidor (MIG-09), ya traducido:
// el estado llega ENTERO cada vez que cambia (no trocitos), así quien se sienta
// a mitad de ronda lo recibe igual que los demás, y no hay que juntar piezas.
//
// estado = {
//   ronda: 12,                      // id de la partida en la BD
//   fase: 'apostes' | 'girant' | 'resultat',
//   fiFase: 1733750000000,          // cuándo acaba la fase (ms, como Date.now())
//   apostes: [{ jugadorId, nombre, color, tipus, valor, quantitat }],  // jugadorId = id de la cuenta
//   resultat: null | { numero: 17, color: 'negre' },   // llega en 'resultat'
//   premis: { [jugadorId]: fichas }                      // en 'resultat'; 0 = ha perdido
//   saldoResultat: number                                // saldo confirmado por el servidor
// }
export const useRuletaStore = defineStore('ruleta', () => {
  // ── Estado ──
  const estado = ref(null) // null = no estoy en la mesa de ruleta
  const miResultado = ref(null) // { ronda, numero, color, apostado, premio } de la última ronda

  // ── Getters ──
  const fase = computed(() => estado.value?.fase ?? null)
  const puedoApostar = computed(() => fase.value === 'apostes')

  function apuestasDe(jugadorId) {
    return (estado.value?.apostes ?? []).filter((a) => a.jugadorId === jugadorId)
  }

  function totalDe(jugadorId) {
    return apuestasDe(jugadorId).reduce((suma, a) => suma + a.quantitat, 0)
  }

  // ── Acciones ──

  // Llega un estado nuevo (de services/ruleta.js).
  function establecer(nuevo) {
    const anterior = estado.value
    estado.value = nuevo
    eventBus.emit('ruleta:estat', nuevo) // para la animación de Ricardo (RIC-09)

    // Solo una vez por ronda: al ENTRAR en la fase de resultado.
    const resultadoNuevo =
      nuevo?.fase === 'resultat' &&
      (anterior?.fase !== 'resultat' || anterior?.ronda !== nuevo.ronda)
    if (resultadoNuevo) cobrar(nuevo)
  }

  // Lo que pasa cuando sale el número: mi premio y los avisos.
  function cobrar({ ronda, resultat, premis = {}, apostes = [], saldoResultat }) {
    const sesion = useSesionStore()
    // Las apuestas van por cuenta (usuarioId), no por socket: así las reconoce el servidor.
    const apostado = totalDe(sesion.usuarioId)
    const premio = premis[sesion.usuarioId] ?? 0

    if (apostado > 0) {
      miResultado.value = { ronda, ...resultat, apostado, premio }
      eventBus.emit('ruleta:resultatPersonal', {
        mesaId: estado.value.mesaId,
        ronda,
        premio
      })

      useVisitaStore().partidaJugada('ruleta') // cuenta para el resumen (JAN-10)
      // Lo apostado ya se restó al apostar: ahora se suma lo que te devuelven.
      if (Number.isFinite(saldoResultat)) sesion.actualitzarSaldo(saldoResultat)
      else if (premio > 0) sesion.actualitzarSaldo(sesion.saldo + premio)
    } else {
      miResultado.value = null
    }

    // Avisos de premio gordo (JAN-11) de toda la mesa: el composable decide si es «gordo».
    // (las claves de un objeto siempre son texto: por eso el String)
    for (const [jugadorId, fichas] of Object.entries(premis)) {
      const nombre = apostes.find((a) => String(a.jugadorId) === jugadorId)?.nombre
      if (fichas > 0 && nombre) eventBus.emit('premi:gran', { nombre, fichas })
    }
  }

  function vaciar() {
    estado.value = null
    miResultado.value = null
    eventBus.emit('ruleta:estat', null)
  }

  return { estado, miResultado, fase, puedoApostar, apuestasDe, totalDe, establecer, vaciar }
})
