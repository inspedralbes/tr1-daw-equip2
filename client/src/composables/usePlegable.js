// Panel que se puede plegar y desplegar (JAN-13).
// Recuerda cómo lo dejaste: si plegas el chat y recargas, sigue plegado.
//
// Uso:  const { abierto, alternar } = usePlegable('xat')
import { ref, watch } from 'vue'

const PREFIJO = 'casinoplaza.plegat.'

// localStorage puede fallar (modo privado...): igual que el token en el store de sesión.
function leer(clave) {
  try {
    const valor = localStorage.getItem(PREFIJO + clave)
    return valor === null ? null : valor === '1'
  } catch {
    return null
  }
}

function guardar(clave, abierto) {
  try {
    localStorage.setItem(PREFIJO + clave, abierto ? '1' : '0')
  } catch {
    // Sin almacenamiento funciona igual: solo que no se recuerda al recargar.
  }
}

export function usePlegable(clave, abiertoPorDefecto = true) {
  const abierto = ref(leer(clave) ?? abiertoPorDefecto)

  watch(abierto, (valor) => guardar(clave, valor))

  function alternar() {
    abierto.value = !abierto.value
  }

  return { abierto, alternar }
}
