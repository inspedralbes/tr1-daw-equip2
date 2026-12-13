import { useSalaVideo } from '/sala.js'
import { detectarVeu } from '/veu.js'
import { watchEffect } from 'vue'

const informar = body => fetch('/resultat', { method: 'POST', body })
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms))
const usuaris = []
const connexions = new Set()
window.RTCPeerConnection = class extends RTCPeerConnection {
  constructor(config) {
    super(config)
    connexions.add(this)
  }
  close() {
    super.close()
    connexions.delete(this)
  }
}

async function fins(condicio, nom) {
  for (let i = 0; i < 100; i++) {
    if (await condicio()) return
    await esperar(150)
  }
  await informar(JSON.stringify(usuaris.map(({video}) => [video.error.value,
    video.local.value?.getTracks().map(t => t.kind), video.remots.value.map(r => r.estat)])))
  for (const pc of connexions) {
    const stats = await pc.getStats()
    await informar(JSON.stringify([...stats.values()].filter(r => r.type === 'inbound-rtp')
      .map(r => [r.kind, r.packetsReceived, r.totalSamplesReceived, r.framesDecoded])))
  }
  throw Error(nom)
}

async function entrar(zona, x) {
  const nom = 'Prova' + usuaris.length
  const socket = io({ forceNew: true, auth: { nom, zona, x } })
  const video = useSalaVideo(socket, {
    carregarIceServers: async () => { throw Error('TURN no disponible') }
  })
  const elements = new Map()
  const deixar = watchEffect(() => {
    for (const remot of video.remots.value) {
      if (!remot.stream || elements.has(remot.id)) continue
      const element = document.createElement('video')
      element.autoplay = true
      element.srcObject = remot.stream
      document.body.append(element)
      elements.set(remot.id, element)
    }
    for (const [id, element] of elements) {
      if (!video.remots.value.some(r => r.id === id)) {
        element.srcObject = null
        element.remove()
        elements.delete(id)
      }
    }
  }, { flush: 'sync' })
  usuaris.push({ socket, video, deixar })
  let sala = zona
  if (zona === 'bar') {
    sala = await new Promise(resolve => socket.once('webrtc:proximitat', dades => resolve(dades.sala)))
    socket.on('webrtc:proximitat', dades => { if (!dades.sala) video.sortir() })
  }
  await video.unirse(sala, nom)
  await fins(() => video.confirmada.value, 'unió')
  if (video.estatIce.value !== 'senseTurn') throw Error('alternativa STUN')
}

async function comprovar(n) {
  const total = n * (n - 1)
  let audio, video
  await fins(async () => {
    audio = video = 0
    for (const pc of connexions) {
      const stats = await pc.getStats()
      stats.forEach(r => {
        if (r.type !== 'inbound-rtp') return
        if (r.kind === 'audio' && r.totalSamplesReceived > 0) audio++
        if (r.kind === 'video' && r.framesDecoded > 0) video++
      })
    }
    return connexions.size === total && audio === total && video === total &&
      usuaris.every(u => u.video.remots.value.length === n - 1)
  }, 'recepció ' + n)
  await informar(n + ' participants, àudio ' + audio + ', vídeo ' + video +
    ', heap JS (bytes) ' + performance.memory?.usedJSHeapSize)
}

function sortir() {
  const { socket, video, deixar } = usuaris.pop()
  const pistes = video.local.value?.getTracks() ?? []
  video.sortir()
  deixar()
  socket.disconnect()
  if (pistes.some(p => p.readyState !== 'ended')) throw Error('pista activa')
}

try {
  await informar(navigator.userAgent)
  await entrar('roulette')
  for (let n = 2; n <= 6; n++) {
    await entrar('roulette')
    await comprovar(n)
  }
  await fins(() => usuaris.every(u => u.video.remots.value.every(r =>
    r.tipusConnexio === 'Directa')), 'tipus de connexió')
  await informar('30 connexions directes')
  const flux = usuaris[0].video.local.value
  const micro = flux.getAudioTracks()[0]
  const camera = flux.getVideoTracks()[0]
  let veu = false
  const aturar = detectarVeu(flux, actiu => { veu = actiu })
  camera.enabled = false
  await fins(() => veu, 'veu sense càmera')
  micro.enabled = false
  await fins(() => !veu, 'silenci')
  micro.enabled = camera.enabled = true
  await fins(() => veu, 'reactivació')
  aturar()
  await informar('Indicador local i pistes reactivades')
  sortir()
  await comprovar(5)
  while (usuaris.length) sortir()
  await entrar('blackjack')
  await entrar('blackjack')
  await comprovar(2)
  while (usuaris.length) sortir()
  await Promise.all([entrar('bar', 100), entrar('bar', 170)])
  await comprovar(2)
  sortir()
  await fins(() => !usuaris[0].video.dins.value, 'sortida del bar')
  sortir()
  await informar('Bar tancat')

  const dispositius = navigator.mediaDevices
  const obrir = dispositius.getUserMedia.bind(dispositius)
  await entrar('roulette')
  dispositius.getUserMedia = opcions => opcions.video
    ? Promise.reject(new DOMException('Sense càmera', 'NotFoundError')) : obrir(opcions)
  await entrar('roulette')
  if (usuaris[1].video.local.value.getVideoTracks().length) throw Error('càmera inesperada')
  dispositius.getUserMedia = async () => { throw new DOMException('Denegat', 'NotAllowedError') }
  await entrar('roulette')
  const receptor = usuaris[2].video
  if (receptor.local.value) throw Error('permisos')
  await fins(() => receptor.remots.value.filter(r =>
    r.stream?.getAudioTracks().some(p => !p.muted)).length === 2, 'recepció sense permisos')
  await informar('Només àudio i receptor sense permisos')
  while (usuaris.length) sortir()
  dispositius.getUserMedia = () => obrir({ video: true, audio: false })
  await entrar('blackjack')
  dispositius.getUserMedia = obrir
  await entrar('blackjack')
  await fins(() => usuaris[1].video.remots.value[0]?.stream?.getVideoTracks().some(p => !p.muted),
    'vídeo sense micro')
  if (usuaris[0].video.local.value.getAudioTracks().length) throw Error('micro inesperat')
  await informar('Vídeo sense micròfon')
  while (usuaris.length) sortir()

  // Canvi de zona mentre encara es prepara la primera de dues ofertes.
  const escoltes = new Map()
  const fals = {
    on: (nom, funcio) => escoltes.set(nom, funcio),
    off: nom => escoltes.delete(nom),
    emit() {}
  }
  const prova = useSalaVideo(fals)
  await prova.unirse('roulette', 'Prova')
  const crearOferta = RTCPeerConnection.prototype.createOffer
  let rebutjar
  RTCPeerConnection.prototype.createOffer = () => new Promise((resolve, reject) => { rebutjar = reject })
  const pendent = escoltes.get('webrtc:peers')({
    sala: 'roulette', peers: [{ id: 'a', nom: 'A' }, { id: 'b', nom: 'B' }]
  })
  RTCPeerConnection.prototype.createOffer = crearOferta
  prova.sortir()
  rebutjar(new Error('Negociació interrompuda'))
  await pendent
  if (connexions.size || prova.remots.value.length || escoltes.size || prova.error.value) {
    throw Error('connexions antigues')
  }
  for (let i = 0; i < 10; i++) {
    const intent = prova.unirse(i % 2 ? 'roulette' : 'blackjack', 'Prova')
    prova.sortir()
    await intent
    if (prova.local.value || escoltes.size) throw Error('recursos pendents')
  }
  await informar('Canvis ràpids i neteja')
  if (connexions.size) throw Error('connexions obertes')
  await informar('OK')
} catch (error) {
  await informar('ERROR ' + error.stack)
}
