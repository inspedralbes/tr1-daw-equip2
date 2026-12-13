// Avisos del casino (JAN-11): conecta lo que pasa en el juego con el store de avisos.
//
// Ninguna de estas cosas tiene un evento propio: todas salen de datos que ya tenemos
// (la zona y el estado de los jugadores, que manda el servidor, y la llamada de Jordi).
// Por eso son `watch`: miramos cómo cambia un dato y, si cambia, avisamos.
//
// Uso (en CasinoView):  useAvisosCasino({ confirmada })
//   confirmada: el ref de useVideoZona que dice si el servidor ha aceptado la llamada.
import { computed, onUnmounted, watch } from 'vue'
import { useAvisosStore } from '@/stores/avisos'
import { useJugadoresStore } from '@/stores/jugadores'
import { useSesionStore } from '@/stores/sesion'
import { buscarZona } from '@/data/zonas'
import { eventBus } from '@/services/eventBus'
import { CARTA } from '@/services/bar'

// A partir de cuántas fichas un premio es «gran» y se avisa a todo el casino.
export const PREMIO_GRANDE = 500

export function useAvisosCasino({ confirmada }) {
  const avisos = useAvisosStore()
  const jugadores = useJugadoresStore()
  const sesion = useSesionStore()

  const miZona = computed(() => jugadores.buscar(sesion.id)?.zona ?? null)

  // ── 1. Entrar y salir de una zona ──
  // clave 'zona': si cruzas varias zonas seguidas, solo queda el último aviso.
  watch(miZona, (nueva, anterior) => {
    if (nueva) {
      const zona = buscarZona(nueva)
      avisos.mostrar(`Has entrat a ${zona.nombre}`, { icono: zona.icono, clave: 'zona' })
    } else if (anterior) {
      avisos.mostrar(`Has sortit de ${buscarZona(anterior).nombre}`, {
        icono: '🚶',
        clave: 'zona',
      })
    }
  })

  // ── 2. Empieza y acaba la llamada ──
  // `confirmada` pasa a true cuando el servidor nos mete en la sala (webrtc:peers).
  watch(confirmada, (ahora, antes) => {
    if (ahora) {
      avisos.mostrar(`Trucada iniciada a ${buscarZona(miZona.value).nombre}`, {
        tipo: 'exit',
        icono: '📞',
        clave: 'trucada',
      })
    } else if (antes) {
      avisos.mostrar('Trucada finalitzada', { icono: '📴', clave: 'trucada' })
    }
  })

  // ── 3. Alguien se sienta a tu mesa o se levanta ──
  // Los demás jugadores que están en mi zona: { id, nombre }.
  const vecinos = computed(() => {
    if (!miZona.value) return []
    return jugadores.lista
      .filter((j) => j.zona === miZona.value && j.id !== sesion.id)
      .map((j) => ({ id: j.id, nombre: j.nombre }))
  })

  watch([miZona, vecinos], ([zona, ahora], [zonaAntes, antes]) => {
    // Si he cambiado YO de zona, todos los vecinos son nuevos: ya avisa el punto 1.
    if (!zona || zona !== zonaAntes) return
    const idsAntes = new Set(antes.map((j) => j.id))
    const idsAhora = new Set(ahora.map((j) => j.id))
    for (const j of ahora) {
      if (!idsAntes.has(j.id))
        avisos.mostrar(`${j.nombre} s'ha assegut a la teva taula`, { icono: '🪑' })
    }
    for (const j of antes) {
      if (!idsAhora.has(j.id)) avisos.mostrar(`${j.nombre} ha marxat de la taula`, { icono: '👋' })
    }
  })

  // ── 4. Alguien entra en el casino o se va ──
  const enCasino = computed(() =>
    jugadores.enCasino
      .filter((j) => j.id !== sesion.id)
      .map((j) => ({ id: j.id, nombre: j.nombre })),
  )

  watch(enCasino, (ahora, antes) => {
    const idsAntes = new Set(antes.map((j) => j.id))
    const idsAhora = new Set(ahora.map((j) => j.id))
    for (const j of ahora) {
      if (!idsAntes.has(j.id)) avisos.mostrar(`${j.nombre} ha entrat al casino`, { icono: '✨' })
    }
    for (const j of antes) {
      if (!idsAhora.has(j.id)) avisos.mostrar(`${j.nombre} ha sortit del casino`, { icono: '🚪' })
    }
  })

  // ── 5. Premio gordo ──
  // Lo emiten la tragaperras (PhaserCanvas.vue) y la ruleta (stores/ruleta.js):
  // eventBus.emit('premi:gran', { nombre, fichas })
  function alGanarPremio({ nombre, fichas }) {
    if (fichas < PREMIO_GRANDE) return
    const quien = nombre === sesion.nombre ? 'Has' : `${nombre} ha`
    avisos.mostrar(`${quien} guanyat ${fichas.toLocaleString('ca')} fitxes!`, {
      tipo: 'premi',
      icono: '🏆',
    })
  }
  eventBus.on('premi:gran', alGanarPremio)

  // ── 6. Alguien se toma algo en la barra del bar ──
  // Solo si estoy en el bar: a los del resto del casino no les importa.
  // Lo mío ya lo dice el panel de la barra.
  function alServirBebida({ nombre, producte, propia }) {
    if (propia || miZona.value !== 'bar') return
    const bebida = CARTA.find((b) => b.id === producte)
    if (bebida) avisos.mostrar(`${nombre} s'ha pres ${bebida.text}`, { icono: bebida.icona })
  }
  eventBus.on('bar:beguda', alServirBebida)

  // Al salir del casino: dejar de escuchar el bus y quitar los avisos que queden.
  onUnmounted(() => {
    eventBus.off('premi:gran', alGanarPremio)
    eventBus.off('bar:beguda', alServirBebida)
    avisos.vaciar()
  })
}
