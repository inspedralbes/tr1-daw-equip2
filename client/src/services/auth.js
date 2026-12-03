// Registro e inicio de sesión contra la API del servidor (JAN-08, depende de MIG-07).
//
// Contrato PROPUESTO a Miguel (hay que confirmarlo con él):
//   POST /api/auth/registre  { nom, contrasenya } → 201 { token, usuari }  · 409 USUARI_EXISTENT
//   POST /api/auth/login     { nom, contrasenya } → 200 { token, usuari }  · 401 CREDENCIALS_INCORRECTES
//   GET  /api/auth/jo        (Authorization: Bearer <token>) → 200 { usuari } · 401
//   usuari = { id, nom, saldo, foto }   ·   errores: { error, codigo }
import { peticion, ErrorApi } from './api'
import * as simulada from './authSimulada' // ⚠️ PROVISIONAL hasta MIG-07

const SIMULAR = true // ⚠️ PROVISIONAL: se borra (con el import de arriba) cuando llegue MIG-07

// Código del servidor → mensaje para el usuario.
const MENSAJES = {
  USUARI_EXISTENT: 'Aquest nom ja està registrat. Tria-ne un altre o inicia sessió.',
  CREDENCIALS_INCORRECTES: 'El nom o la contrasenya no són correctes.',
  DADES_INVALIDES: 'Revisa les dades: el nom ha de tenir 2-20 caràcters i la contrasenya, 8 o més.',
  SENSE_CONNEXIO: "No s'ha pogut connectar amb el servidor.",
}

// Convierte cualquier error en un ErrorApi con un mensaje que se puede enseñar tal cual.
function traducir(e) {
  const codigo = e instanceof ErrorApi ? e.codigo : 'ERROR'
  return new ErrorApi(MENSAJES[codigo] ?? 'Alguna cosa ha fallat. Torna-ho a provar.', {
    estado: e.estado ?? 0,
    codigo,
  })
}

export async function registrar(datos) {
  try {
    if (SIMULAR) return await simulada.registrar(datos)
    return await peticion('/api/auth/registre', { metodo: 'POST', cuerpo: datos })
  } catch (e) {
    throw traducir(e)
  }
}

export async function iniciarSesion(datos) {
  try {
    if (SIMULAR) return await simulada.iniciarSesion(datos)
    return await peticion('/api/auth/login', { metodo: 'POST', cuerpo: datos })
  } catch (e) {
    throw traducir(e)
  }
}

export async function obtenerPerfil(token) {
  try {
    if (SIMULAR) return await simulada.obtenerPerfil(token)
    return await peticion('/api/auth/jo', { token })
  } catch (e) {
    throw traducir(e)
  }
}
