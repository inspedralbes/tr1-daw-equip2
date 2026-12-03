// ⚠️ PROVISIONAL (JAN-08): imita las rutas de login del servidor hasta que Miguel tenga MIG-07.
//
// - Usuarios de prueba: anna, biel, clara, dani y eva, contraseña Prova1234 (los mismos que
//   docker/mysql/init/02-dades-prova.sql de Jordi, así seguirán valiendo con el servidor real).
// - Los que te registres se guardan en memoria: se pierden al recargar (F5).
// - Las contraseñas NO se guardan en ningún sitio del navegador.
//
// Cuando llegue MIG-07 se borra este archivo y las líneas SIMULAR de auth.js. Ver la guía.
import { ErrorApi } from './api'

const CONTRASENYA_PROVA = 'Prova1234'
const usuarios = new Map(
  ['anna', 'biel', 'clara', 'dani', 'eva'].map((nom, i) => [
    nom,
    { id: i + 1, nom, saldo: 1000, foto: null },
  ]),
)
let siguienteId = usuarios.size + 1

const esperar = () => new Promise((resolve) => setTimeout(resolve, 400)) // como si fuera la red
const tokenDe = (usuario) => `simulat.${usuario.id}.${usuario.nom}`

export async function registrar({ nom, contrasenya }) {
  await esperar()
  const clave = nom.toLowerCase()
  if (usuarios.has(clave)) {
    throw new ErrorApi('Ja existeix', { estado: 409, codigo: 'USUARI_EXISTENT' })
  }
  if (contrasenya.length < 8) {
    throw new ErrorApi('Contrasenya curta', { estado: 400, codigo: 'DADES_INVALIDES' })
  }
  const usuario = { id: siguienteId++, nom, saldo: 1000, foto: null }
  usuarios.set(clave, usuario)
  return { token: tokenDe(usuario), usuari: { ...usuario } }
}

export async function iniciarSesion({ nom, contrasenya }) {
  await esperar()
  const usuario = usuarios.get(nom.toLowerCase())
  // En la simulación, los usuarios registrados ahora aceptan cualquier contraseña de 8+.
  const correcta =
    usuario && (usuario.id > 5 ? contrasenya.length >= 8 : contrasenya === CONTRASENYA_PROVA)
  if (!correcta) {
    throw new ErrorApi('Credencials', { estado: 401, codigo: 'CREDENCIALS_INCORRECTES' })
  }
  return { token: tokenDe(usuario), usuari: { ...usuario } }
}

export async function obtenerPerfil(token) {
  await esperar()
  const nom = token?.split('.')[2] ?? ''
  const usuario = usuarios.get(nom.toLowerCase())
  if (!token?.startsWith('simulat.') || !usuario) {
    throw new ErrorApi('Token', { estado: 401, codigo: 'TOKEN_INVALID' })
  }
  return { usuari: { ...usuario } }
}
