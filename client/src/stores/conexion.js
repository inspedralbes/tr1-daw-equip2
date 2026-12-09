import { ref } from 'vue'
import { defineStore } from 'pinia'

// Store de conexión (JAN-13): en qué estado está el socket, para enseñarlo con palabras.
//   'inactiva'     → no hemos entrado (o hemos salido nosotros): no hay nada que avisar
//   'conectada'    → todo bien
//   'reconectando' → se ha cortado y Socket.IO lo está reintentando solo
//   'caida'        → muchos intentos sin respuesta, o el servidor nos ha echado
//   'recuperada'   → vuelve a haber conexión, pero el servidor ya no recuerda la partida
//                    ⚠️ hasta MIG-10 (volver al mismo sitio en menos de 30 s): entonces este
//                    estado desaparece y se pasa directamente a 'conectada'.
const INTENTOS_HASTA_CAIDA = 5 // ~15 s con los tiempos de espera por defecto de Socket.IO

export const useConexionStore = defineStore('conexion', () => {
  // ── Estado ──
  const estado = ref('inactiva')
  const intentos = ref(0)

  // ── Acciones ── (las llama socket.js con los eventos de Socket.IO)

  function alConectar() {
    const veniaDeUnCorte = estado.value === 'reconectando' || estado.value === 'caida'
    estado.value = veniaDeUnCorte ? 'recuperada' : 'conectada'
    intentos.value = 0
  }

  // motivo: el que da Socket.IO en el evento 'disconnect'.
  function alDesconectar(motivo) {
    if (motivo === 'io client disconnect') {
      // Hemos salido nosotros (botón Sortir): no es un error.
      estado.value = 'inactiva'
    } else if (motivo === 'io server disconnect') {
      // Nos ha echado el servidor: Socket.IO NO reintenta en este caso.
      estado.value = 'caida'
    } else {
      // Servidor reiniciado, wifi caído...: Socket.IO reintenta solo.
      estado.value = 'reconectando'
    }
    intentos.value = 0
  }

  function alReintentar(numero) {
    intentos.value = numero
    if (numero >= INTENTOS_HASTA_CAIDA) estado.value = 'caida'
  }

  return { estado, intentos, alConectar, alDesconectar, alReintentar }
})
