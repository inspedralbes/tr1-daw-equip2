// Ruleta (JAN-09 + MIG-09): fa de pont entre el servidor de Miguel i el panell de Jose.
//
// El servidor (server/sockets/ruleta.js) parla en castellà i el panell en català,
// així que aquí traduïm d'un format a l'altre i el store no ha de saber res del servidor.
//   servidor → nosaltres: 'estadoMesaRuleta'  { mesaId, partidaId, estado, cierre, numero, color, apuestas }
//                         'resultadoRuleta'   { mesaId, numero, color, apuestas: [{ ..., premio }] }
//   nosaltres → servidor: 'apostarRuleta'     { tipo, valor, cantidad } → { ok, saldo } | { ok: false, error }
// La taula la tria el servidor per la posició: quan t'acostes a una t'hi fica sol.
// El protocol complet és a shared/protocol-v1.md (apartat Ruleta).
import { apostarRuleta, entrarMesaRuleta } from './socket'
import { eventBus } from './eventBus'
import { validar } from '@/data/ruleta'
import { useSesionStore } from '@/stores/sesion'
import { useRuletaStore } from '@/stores/ruleta'
import { useJugadoresStore } from '@/stores/jugadores'

// Mentre surt el número, el servidor espera 5 s abans d'obrir una altra ronda.
const PAUSA_RESULTAT = 5000

const FASE = { apostant: 'apostes', girant: 'girant', resolta: 'resultat' }
const COLOR = { rojo: 'vermell', negro: 'negre', verde: 'verd' }

// Les apostes: el nom del tipus i dels valors canvia d'un costat a l'altre.
const TIPO = {
  numero: 'numero',
  color: 'color',
  paritat: 'paridad',
  meitat: 'mitad',
  dotzena: 'docena',
  columna: 'columna',
}
const VALOR = {
  vermell: 'rojo',
  negre: 'negro',
  parell: 'par',
  senar: 'impar',
  baix: 'bajo',
  alt: 'alto',
}
const TIPUS = {
  numero: 'numero',
  color: 'color',
  paridad: 'paritat',
  mitad: 'meitat',
  docena: 'dotzena',
  columna: 'columna',
}
const VALOR_CA = {
  rojo: 'vermell',
  negro: 'negre',
  par: 'parell',
  impar: 'senar',
  bajo: 'baix',
  alto: 'alt',
}

// L'última taula de la qual ens ha arribat l'estat (per saber si canviem de taula).
let mesa = null

// Una aposta del servidor, en el format del store.
function traduirAposta(a) {
  const jugador = useJugadoresStore().enCasino.find((j) => j.nombre === a.jugador)
  return {
    jugadorId: a.usuarioId,
    nombre: a.jugador,
    color: jugador?.color ?? null,
    tipus: TIPUS[a.tipo] ?? a.tipo,
    valor: VALOR_CA[a.valor] ?? a.valor,
    quantitat: a.cantidad,
    premio: a.premio ?? 0,
    saldo: a.saldo,
    pagoCorrecto: a.pagoCorrecto,
  }
}

function agruparPremis(apostes) {
  return apostes.reduce((premis, aposta) => {
    premis[aposta.usuarioId] = (premis[aposta.usuarioId] ?? 0) + (aposta.premio ?? 0)
    return premis
  }, {})
}

function saldoResultat(apostes, usuarioId) {
  const guanyadora = [...apostes].reverse().find(
    (aposta) => aposta.usuarioId === usuarioId && aposta.premio > 0 && aposta.pagoCorrecto,
  )
  return guanyadora?.saldo
}

// Arriba l'estat de la ronda (cada cop que algú aposta o canvia la fase).
function rebreEstat(dades) {
  const ruleta = useRuletaStore()

  // mesaId null = t'has allunyat de la taula
  if (!dades?.mesaId) {
    mesa = null
    ruleta.vaciar()
    return
  }

  const anterior = mesa === dades.mesaId ? ruleta.estado : null
  mesa = dades.mesaId
  const fase = FASE[dades.estado] ?? 'apostes'

  // Si ja tenim el resultat d'aquesta ronda, no el perdem.
  if (
    fase === 'resultat' &&
    anterior?.fase === 'resultat' &&
    anterior.ronda === dades.partidaId
  ) return

  const apostes = dades.apuestas ?? []

  ruleta.establecer({
    mesaId: dades.mesaId,
    ronda: dades.partidaId,
    fase,
    fiFase: fase === 'apostes' ? dades.cierre : null,
    apostes: apostes.map(traduirAposta),
    // Qui arriba a mitja pausa també veu el número que ha sortit.
    resultat: dades.numero != null ? { numero: dades.numero, color: COLOR[dades.color] } : null,
    premis: fase === 'resultat' ? agruparPremis(apostes) : {},
    saldoResultat: fase === 'resultat'
      ? saldoResultat(apostes, useSesionStore().usuarioId)
      : undefined,
  })
}

// Arriba el número i els premis de tota la taula.
function rebreResultat(dades) {
  const ruleta = useRuletaStore()
  if (dades?.mesaId !== mesa || !ruleta.estado) return

  // El servidor ens dona el premi de cada aposta: el sumem per jugador.
  const apostes = dades.apuestas ?? []

  ruleta.establecer({
    ...ruleta.estado,
    fase: 'resultat',
    fiFase: Date.now() + PAUSA_RESULTAT,
    apostes: apostes.map(traduirAposta),
    resultat: { numero: dades.numero, color: COLOR[dades.color] },
    premis: agruparPremis(apostes),
    saldoResultat: saldoResultat(apostes, useSesionStore().usuarioId),
  })
}

eventBus.on('ruleta:estado', rebreEstat)
eventBus.on('ruleta:resultado', rebreResultat)

// Retorna { ok, error }. Mai llança.
export async function apostar(apuesta) {
  const sesion = useSesionStore()
  const error = validar(apuesta, sesion.saldo)
  if (error) return { ok: false, error }

  try {
    const respuesta = await apostarRuleta({
      tipo: TIPO[apuesta.tipus],
      valor: VALOR[apuesta.valor] ?? apuesta.valor,
      cantidad: apuesta.quantitat,
    })
    if (!respuesta?.ok) return { ok: false, error: respuesta?.error ?? "No s'ha pogut apostar." }
    sesion.actualitzarSaldo(respuesta.saldo) // el servidor ja ha restat el que has apostat
    return { ok: true }
  } catch {
    return { ok: false, error: 'El servidor no respon. Torna-ho a provar.' }
  }
}

// Quan surt el panell. El servidor ja t'ha ficat a la taula en acostar-t'hi,
// però ho tornem a demanar per si l'estat s'ha perdut (p. ex. després de reconnectar).
// Retorna la funció per quan te'n vas.
export function sentarse(alError) {
  let activo = true
  entrarMesaRuleta()
    .then((respuesta) => {
      if (activo && !respuesta?.ok) {
        alError(respuesta?.error ?? "No s'ha pogut entrar a la taula.")
      }
    })
    .catch((error) => {
      if (!activo) return
      console.warn('No s’ha pogut sincronitzar l’entrada a la ruleta:', error)
      alError('El servidor no respon. Torna-ho a provar.')
    })

  return () => {
    activo = false
    mesa = null
    useRuletaStore().vaciar()
  }
}
