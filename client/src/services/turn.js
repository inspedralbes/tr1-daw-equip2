import { peticion } from './api'

// Obtenir les credencials temporals del servidor TURN.
export async function obtenirIceServers(token) {
  const resposta = await peticion('/api/turn-credentials', {
    token,
  })

  if (!Array.isArray(resposta.iceServers) || resposta.iceServers.length === 0) {
    throw new Error('Configuració ICE no vàlida.')
  }

  return resposta.iceServers
}