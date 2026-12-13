// No marxar a mitja partida: mentre tens una mà de blackjack sense acabar o apostes a la
// ruleta que encara no s'han resolt, no pots sortir de la taula ni del casino.
//
// Vue decideix QUAN estàs lligat a la taula i ho diu a Phaser ('partida:limit');
// Phaser no et deixa sortir de la zona i, quan ho intentes, ho diu ('partida:no-pots-sortir')
// i aquí surt l'avís.
//
// Ús (a CasinoView):  const { enPartida, avisarNoPotsSortir } = useBloqueigPartida()
import { computed, onUnmounted, watch } from 'vue'
import { useAvisosStore } from '@/stores/avisos'
import { useRuletaStore } from '@/stores/ruleta'
import { useSesionStore } from '@/stores/sesion'
import { eventBus } from '@/services/eventBus'

export function useBloqueigPartida() {
  const avisos = useAvisosStore()
  const ruleta = useRuletaStore()
  const sesion = useSesionStore()

  // null = pots anar on vulguis
  // { joc: 'blackjack' }                         → no surts de la zona del blackjack
  // { joc: 'ruleta', mesaId: 'roulette_01' }     → no t'allunyes de la taula de ruleta
  const limit = computed(() => {
    const ma = sesion.manoBlackjack
    if (ma && !ma.acabada) return { joc: 'blackjack' }

    // a la ruleta, fins que surt el número (fase «resultat») les apostes estan en joc
    const estat = ruleta.estado
    if (estat && estat.fase !== 'resultat' && ruleta.totalDe(sesion.usuarioId) > 0) {
      return { joc: 'ruleta', mesaId: estat.mesaId }
    }
    return null
  })

  const enPartida = computed(() => limit.value !== null)

  // Phaser pot arrencar després: quan està preparat, li tornem a enviar
  const enviarLimit = () => eventBus.emit('partida:limit', limit.value)
  watch(limit, enviarLimit, { immediate: true })
  eventBus.on('preparat', enviarLimit)

  // clau: si l'intentes molts cops seguits, només en queda un
  function avisarNoPotsSortir() {
    const que = limit.value?.joc === 'ruleta' ? 'la ronda de ruleta' : 'la mà de blackjack'
    avisos.mostrar(`Has d'acabar ${que} per poder sortir`, {
      tipo: 'avis',
      icono: '⚠️',
      clave: 'no-sortir',
    })
  }
  eventBus.on('partida:no-pots-sortir', avisarNoPotsSortir)

  onUnmounted(() => {
    eventBus.off('preparat', enviarLimit)
    eventBus.off('partida:no-pots-sortir', avisarNoPotsSortir)
    eventBus.emit('partida:limit', null)
  })

  return { enPartida, avisarNoPotsSortir }
}
