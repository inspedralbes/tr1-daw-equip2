// Compartim el context, però cada participant té el seu propi analitzador.
let context = null
let participants = 0

function reprendre() {
  if (context?.state === 'suspended') context.resume().catch(() => {})
}

function alliberarContext() {
  if (!context || participants > 0) return
  window.removeEventListener('pointerdown', reprendre)
  window.removeEventListener('keydown', reprendre)
  context.close().catch(() => {})
  context = null
}

export function detectarVeu(stream, mostrar) {
  let aturar = () => {}

  function actualitzarPista() {
    aturar()
    const pista = stream.getAudioTracks().find(p => p.readyState === 'live')
    if (!pista || !window.AudioContext) return

    let font
    let analitzador
    try {
      if (!context) {
        context = new window.AudioContext()
        window.addEventListener('pointerdown', reprendre)
        window.addEventListener('keydown', reprendre)
      }
      font = context.createMediaStreamSource(stream)
      analitzador = context.createAnalyser()
      analitzador.fftSize = 2048
      // No connectem la sortida als altaveus: el vídeo ja reprodueix l'àudio.
      font.connect(analitzador)
    } catch {
      font?.disconnect()
      analitzador?.disconnect()
      alliberarContext()
      return
    }

    participants++
    const mostres = new Float32Array(analitzador.fftSize)
    let parlant = false
    let silencis = 0

    function comprovar() {
      if (pista.readyState !== 'live') return aturar()
      if (!pista.enabled || pista.muted || context.state !== 'running') {
        parlant = false
        silencis = 0
      } else {
        analitzador.getFloatTimeDomainData(mostres)
        let suma = 0
        for (const valor of mostres) suma += valor * valor
        const volum = Math.sqrt(suma / mostres.length)

        // Dos llindars i 300 ms de marge per a les pauses entre paraules.
        if (volum >= (parlant ? 0.015 : 0.03)) {
          parlant = true
          silencis = 0
        } else if (++silencis >= 5) {
          parlant = false
        }
      }
      mostrar(parlant)
    }

    const interval = setInterval(comprovar, 60)
    aturar = () => {
      clearInterval(interval)
      font.disconnect()
      analitzador.disconnect()
      participants--
      alliberarContext()
      mostrar(false)
      aturar = () => {}
    }
  }

  stream.addEventListener('addtrack', actualitzarPista)
  stream.addEventListener('removetrack', actualitzarPista)
  actualitzarPista()
  return () => {
    stream.removeEventListener('addtrack', actualitzarPista)
    stream.removeEventListener('removetrack', actualitzarPista)
    aturar()
  }
}
