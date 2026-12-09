import { peticion } from './api'

export async function pujarFoto(fitxer, token) {
  const dades = new FormData()
  dades.append('foto', fitxer)

  return await peticion('/api/perfil/foto', {
    metodo: 'POST',
    cuerpo: dades,
    token,
  })
}