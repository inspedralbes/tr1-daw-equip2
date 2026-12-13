import { ref } from 'vue'
import { defineStore } from 'pinia'

// Store de avisos (JAN-11): las notificaciones pequeñas que aparecen y se van solas.
// Cualquier parte de la app puede avisar: avisos.mostrar('Has entrat al Bar', { icono: '🍸' })
// Cada aviso: { id, texto, tipo, icono, clave }
//   tipo: 'info' | 'exit' | 'error' | 'premi' | 'avis' (cambia el color y cuánto dura)
//         'avis' = advertencia en ámbar (p. ej. «Has d'acabar la partida per poder sortir»)
//   clave: opcional. Un aviso nuevo con la misma clave sustituye al anterior
//          (p. ej. 'zona': si cruzas tres zonas seguidas, solo ves la última).

const DURACION = { info: 4000, exit: 4000, premi: 6000, error: 7000, avis: 5000 } // milisegundos
const MAXIMO = 4 // más avisos a la vez taparían la pantalla: se quita el más antiguo

// Los temporizadores no son estado de la interfaz: fuera de Pinia, en un Map normal.
const temporizadores = new Map()
let siguienteId = 1

export const useAvisosStore = defineStore('avisos', () => {
  // ── Estado ──
  const lista = ref([])

  // ── Acciones ──

  // Devuelve el id del aviso, por si se quiere cerrar antes de tiempo.
  function mostrar(texto, { tipo = 'info', icono = '', clave = null, duracion } = {}) {
    if (clave) {
      const anterior = lista.value.find((a) => a.clave === clave)
      if (anterior) cerrar(anterior.id)
    }

    const id = siguienteId++
    lista.value.push({ id, texto, tipo, icono, clave })
    if (lista.value.length > MAXIMO) cerrar(lista.value[0].id)

    // Desaparece solo: nadie tiene que cerrarlo a mano.
    temporizadores.set(
      id,
      setTimeout(() => cerrar(id), duracion ?? DURACION[tipo] ?? DURACION.info),
    )
    return id
  }

  function cerrar(id) {
    clearTimeout(temporizadores.get(id))
    temporizadores.delete(id)
    lista.value = lista.value.filter((a) => a.id !== id)
  }

  // Al salir del casino: que no se queden avisos de una partida en la siguiente pantalla.
  function vaciar() {
    for (const temporizador of temporizadores.values()) clearTimeout(temporizador)
    temporizadores.clear()
    lista.value = []
  }

  return { lista, mostrar, cerrar, vaciar }
})
