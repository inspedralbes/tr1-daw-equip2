// Videotrucada en malla (un RTCPeerConnection per cada altre participant) amb
// la senyalització passant pel servidor de Socket.IO (JOR-01).
//
// Ús:
//   const { local, remots, dins, error, unirse, sortir } = useSalaVideo(socket)
//   await unirse('taula-1', 'Jordi')
//
// Regla clau: el nouvingut és qui truca (envia l'oferta) a tots els qui ja hi
// són. Així dues persones mai es creuen ofertes.
// El socket el crea qui crida el composable (JAN-04: un únic servei de Socket.IO).
// Esdeveniments documentats a doc/protocol-webrtc.md.

import { markRaw, onUnmounted, ref } from 'vue'

// Només STUN: es fa servir si no ens passen carregarIceServers o si el servidor
// no ens dona les credencials del TURN (JOR-05).
const ICE_PER_DEFECTE = [{ urls: 'stun:stun.l.google.com:19302' }]

const MISSATGES_ERROR = {
  SALA_PLENA: 'La sala és plena (màxim 6 persones).',
  DADES_INVALIDES: 'Les dades de la trucada no són vàlides.',
  ZONA_INVALIDA: 'No pots entrar en aquesta sala des de la teva zona.',
}

const ESTATS = {
  connected: 'connectat',
  failed: 'fallada',
  disconnected: 'desconnectat',
  closed: 'tancada',
}

// carregarIceServers (JOR-05): funció que retorna els servidors STUN i TURN amb
// credencials temporals. Es crida cada cop que entrem a una trucada.
export function useSalaVideo(socket, { iceServers = ICE_PER_DEFECTE, carregarIceServers = null } = {}) {
  const local = ref(null) // el nostre stream (null si no tenim càmera ni micro)
  const remots = ref([]) // [{ id, nom, stream, estat, tipusConnexio }]
  const dins = ref(false)
  const confirmada = ref(false)
  const error = ref('')
  // '' (fora de trucada), 'carregant', 'turn', 'nomesStun' (el servidor no té TURN)
  // o 'senseTurn' (no hem pogut demanar les credencials)
  const estatIce = ref('')

  // Estat intern que Vue no ha de vigilar: id -> { pc, candidatsPendents, remotaFeta, temporitzador }
  const connexions = new Map()
  let streamLocal = null
  let salaActual = null
  let intentTrucada = 0
  let servidorsIce = iceServers

  // ---------- Mitjans locals ----------

  async function obrirMitjans(intent) {
    for (const restriccions of [{ video: true, audio: true }, { audio: true }]) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(restriccions)

        // Si hem canviat de zona, aturem els mitjans de la trucada anterior.
        if (intent !== intentTrucada) {
          stream.getTracks().forEach((pista) => pista.stop())
          return
        }

        streamLocal = stream
        break
      } catch {
        if (intent !== intentTrucada) return

        streamLocal = null
      }
    }

    local.value = streamLocal ? markRaw(streamLocal) : null
  }

  function aturarMitjans() {
    streamLocal?.getTracks().forEach((pista) => pista.stop())
    streamLocal = null
    local.value = null
  }

  // ---------- Llista de remots (el que veu la interfície) ----------

  function actualitza(id, canvis) {
    const remot = remots.value.find((r) => r.id === id)
    if (remot) Object.assign(remot, canvis)
  }

  // Detectar si la connexió utilitza TURN o és directa (JOR-05).
  async function comprovarTipusConnexio(id, pc) {
    try {
      const estadistiques = await pc.getStats()

      // Comprovar que la connexió encara existeix.
      if (connexions.get(id)?.pc !== pc) return
      if (pc.connectionState !== 'connected') return

      let tipusConnexio = ''

      estadistiques.forEach((informe) => {
        if (informe.type !== 'transport') return
        if (!informe.selectedCandidatePairId) return

        const parella = estadistiques.get(informe.selectedCandidatePairId)
        if (!parella) return

        const candidatLocal = estadistiques.get(parella.localCandidateId)
        const candidatRemot = estadistiques.get(parella.remoteCandidateId)

        if (!candidatLocal?.candidateType || !candidatRemot?.candidateType) return

        if (candidatLocal.candidateType === 'relay' || candidatRemot.candidateType === 'relay') {
          tipusConnexio = 'TURN'
        } else if (tipusConnexio !== 'TURN') {
          tipusConnexio = 'Directa'
        }
      })

      actualitza(id, { tipusConnexio: tipusConnexio || 'Desconeguda' })
    } catch {
      // Si no podem obtenir les estadístiques,
      // la videotrucada ha de continuar funcionant.
    }
  }

  // ---------- Connexions ----------

  function crearConnexio(id, nom, esIniciador) {
    const pc = new RTCPeerConnection({ iceServers: servidorsIce })
    const connexio = { pc, candidatsPendents: [], remotaFeta: false, temporitzador: null }
    connexions.set(id, connexio)
    remots.value.push({ id, nom, stream: null, estat: 'connectant', tipusConnexio: '' })

    streamLocal?.getTracks().forEach((pista) => pc.addTrack(pista, streamLocal))

    // Qui truca i no té càmera o micro ha de demanar igualment rebre'ls, o l'oferta
    // no portaria aquestes línies. Qui respon no ho necessita: les agafa de l'oferta.
    if (esIniciador) {
      if (!streamLocal?.getVideoTracks().length)
        pc.addTransceiver('video', { direction: 'recvonly' })
      if (!streamLocal?.getAudioTracks().length)
        pc.addTransceiver('audio', { direction: 'recvonly' })
    }

    pc.onicecandidate = ({ candidate }) => {
      if (candidate) socket.emit('webrtc:ice', { to: id, candidate: candidate.toJSON() })
    }

    pc.ontrack = ({ track, streams }) => {
      actualitza(id, { stream: markRaw(streams[0] ?? new MediaStream([track])) })
    }

    pc.onconnectionstatechange = () => {
      const estat = ESTATS[pc.connectionState]
      if (estat) actualitza(id, { estat })

      if (pc.connectionState === 'connected') {
        comprovarTipusConnexio(id, pc)
      } else {
        actualitza(id, { tipusConnexio: '' })
      }
    }

    // Actualitzar el tipus si WebRTC canvia la connexió.
    connexio.temporitzador = setInterval(() => {
      if (pc.connectionState === 'connected') comprovarTipusConnexio(id, pc)
    }, 3000)

    return connexio
  }

  function tancarConnexio(id) {
    const connexio = connexions.get(id)
    if (!connexio) return

    clearInterval(connexio.temporitzador)
    connexio.pc.onconnectionstatechange = null
    connexio.pc.onicecandidate = null
    connexio.pc.ontrack = null
    connexio.pc.close()
    connexions.delete(id)

    remots.value = remots.value.filter((r) => r.id !== id)
  }

  // Els candidats ICE poden arribar abans que la descripció remota: es guarden i s'apliquen després.
  async function aplicarCandidatsPendents(connexio) {
    connexio.remotaFeta = true
    for (const candidat of connexio.candidatsPendents.splice(0)) {
      try {
        await connexio.pc.addIceCandidate(candidat)
      } catch {
        // Un candidat que no es pot aplicar no ha de tombar la trucada.
      }
    }
  }

  // ---------- Senyalització (esdeveniments del servidor) ----------

  // Som el nouvingut: truquem a tots els qui ja hi eren.
  async function alRebrePeers({ sala, peers }) {
    if (sala !== salaActual) return
    confirmada.value = true
    // Una oferta pot acabar després de penjar o canviar de sala.
    const intent = intentTrucada
    for (const { id, nom } of peers) {
      if (intent !== intentTrucada) return
      try {
        const { pc } = crearConnexio(id, nom, true)
        const oferta = await pc.createOffer()
        if (connexions.get(id)?.pc !== pc) continue
        await pc.setLocalDescription(oferta)
        if (connexions.get(id)?.pc !== pc) continue
        socket.emit('webrtc:offer', { to: id, sdp: { type: oferta.type, sdp: oferta.sdp } })
      } catch (e) {
        if (intent !== intentTrucada) return
        tancarConnexio(id)
        error.value = `No s'ha pogut trucar a ${nom}: ${e.message}`
      }
    }
  }

  // Algú nou ens truca: responem.
  async function alRebreOferta({ from, nom, sdp }) {
    const intent = intentTrucada
    try {
      tancarConnexio(from) // per si en quedés una de vella amb el mateix id
      const connexio = crearConnexio(from, nom, false)
      await connexio.pc.setRemoteDescription(sdp)
      await aplicarCandidatsPendents(connexio)
      const resposta = await connexio.pc.createAnswer()
      await connexio.pc.setLocalDescription(resposta)
      if (connexions.get(from) !== connexio) return
      socket.emit('webrtc:answer', { to: from, sdp: { type: resposta.type, sdp: resposta.sdp } })
    } catch (e) {
      if (intent !== intentTrucada) return
      tancarConnexio(from)
      error.value = `No s'ha pogut respondre a ${nom}: ${e.message}`
    }
  }

  async function alRebreResposta({ from, sdp }) {
    const connexio = connexions.get(from)
    if (!connexio) return
    try {
      await connexio.pc.setRemoteDescription(sdp)
      await aplicarCandidatsPendents(connexio)
    } catch (e) {
      if (connexions.get(from) !== connexio) return
      error.value = `Resposta no vàlida: ${e.message}`
    }
  }

  async function alRebreICE({ from, candidate }) {
    const connexio = connexions.get(from)
    if (!connexio || !candidate) return
    if (!connexio.remotaFeta) {
      connexio.candidatsPendents.push(candidate)
      return
    }
    try {
      await connexio.pc.addIceCandidate(candidate)
    } catch {
      // Vegeu aplicarCandidatsPendents.
    }
  }

  function alMarxar({ id }) {
    tancarConnexio(id)
  }

  function alError({ codi, sala }) {
    if (sala && sala !== salaActual) return
    error.value = MISSATGES_ERROR[codi] ?? codi
    sortir()
  }

  const escoltes = {
    'webrtc:peers': alRebrePeers,
    'webrtc:offer': alRebreOferta,
    'webrtc:answer': alRebreResposta,
    'webrtc:ice': alRebreICE,
    'webrtc:peer-left': alMarxar,
    'webrtc:error': alError,
  }

  // ---------- Servidors ICE (JOR-05) ----------

  // Hi ha algun servidor TURN a la llista?
  function teTurn(servidors) {
    return servidors.some((servidor) => {
      const urls = Array.isArray(servidor.urls) ? servidor.urls : [servidor.urls]
      return urls.some((url) => url.startsWith('turn:') || url.startsWith('turns:'))
    })
  }

  // Carregar les credencials abans de crear les connexions.
  // Si falla, la trucada continua només amb STUN.
  async function carregarServidorsIce(intent) {
    servidorsIce = iceServers
    if (!carregarIceServers) return

    estatIce.value = 'carregant'
    try {
      const servidors = await carregarIceServers()
      if (intent !== intentTrucada) return

      servidorsIce = servidors
      estatIce.value = teTurn(servidors) ? 'turn' : 'nomesStun'
    } catch {
      if (intent !== intentTrucada) return

      servidorsIce = ICE_PER_DEFECTE
      estatIce.value = 'senseTurn'
    }
  }

  // ---------- API pública ----------

  async function unirse(sala, nom) {
    if (dins.value) return

    salaActual = sala
    dins.value = true
    error.value = ''

    intentTrucada++
    const intent = intentTrucada

    await carregarServidorsIce(intent)
    if (intent !== intentTrucada) return

    await obrirMitjans(intent)

    if (!dins.value || intent !== intentTrucada) {
      return
    }

    for (const [esdeveniment, funcio] of Object.entries(escoltes)) {
      socket.on(esdeveniment, funcio)
    }

    socket.emit('webrtc:join', { sala, nom })
  }

  function sortir() {
    intentTrucada++

    if (dins.value && socket.connected) socket.emit('webrtc:leave', { sala: salaActual })
    salaActual = null
    for (const [esdeveniment, funcio] of Object.entries(escoltes)) socket.off(esdeveniment, funcio)
    for (const id of connexions.keys()) tancarConnexio(id)
    aturarMitjans()
    dins.value = false
    confirmada.value = false
    estatIce.value = ''
  }

  onUnmounted(sortir)

  return { local, remots, dins, confirmada, error, estatIce, unirse, sortir }
}
