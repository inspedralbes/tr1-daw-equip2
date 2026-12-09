// Peticiones HTTP a la API del servidor (JAN-08).
// Igual que socket.js con Socket.IO: es el ÚNICO archivo que hace fetch.
import { URL_SERVIDOR } from './config'

// Error con el código HTTP y el código del servidor, para decidir qué mensaje enseñar.
export class ErrorApi extends Error {
  constructor(mensaje, { estado = 0, codigo = 'ERROR' } = {}) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.estado = estado // 401, 409... (0 = no se ha llegado al servidor)
    this.codigo = codigo // 'CREDENCIALS_INCORRECTES', 'USUARI_EXISTENT'...
  }
}

// peticion('/api/auth/login', { metodo: 'POST', cuerpo: {...} }) → los datos JSON de la respuesta.
// Si la respuesta no es 2xx, lanza un ErrorApi.
export async function peticion(ruta, { metodo = 'GET', cuerpo, token } = {}) {
  const opciones = { method: metodo, headers: {} }
 if (cuerpo !== undefined) {
  if (cuerpo instanceof FormData) {
    // Enviar fitxers sense convertir-los a JSON.
    opciones.body = cuerpo
  } else {
    opciones.headers['Content-Type'] = 'application/json'
    opciones.body = JSON.stringify(cuerpo)
  }
}
  if (token) opciones.headers.Authorization = `Bearer ${token}`

  let respuesta
  try {
    respuesta = await fetch(`${URL_SERVIDOR}${ruta}`, opciones)
  } catch {
    // fetch solo falla así si no hay red o el servidor está apagado.
    throw new ErrorApi("No s'ha pogut connectar amb el servidor.", { codigo: 'SENSE_CONNEXIO' })
  }

  // Un 500 de Express puede venir en HTML: si no es JSON, se usa un objeto vacío.
  const datos = await respuesta.json().catch(() => ({}))

  // fetch NO lanza error con un 401 o un 409: hay que mirar respuesta.ok.
  if (!respuesta.ok) {
    throw new ErrorApi(datos.error ?? `Error ${respuesta.status}`, {
      estado: respuesta.status,
      codigo: datos.codigo ?? 'ERROR',
    })
  }
  return datos
}
