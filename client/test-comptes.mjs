/* global process */
// Ajuda per als scripts de prova (test-*.mjs): des de MIG-07, per connectar-se al Socket.IO
// cal haver iniciat sessió. Això crea un compte de prova i en retorna el token.
//
//   const { nom, token } = await crearCompte('Ana')
//   const socket = io(URL_SERVIDOR, { autoConnect: false, auth: { token } })
export const URL_SERVIDOR = process.env.URL_SERVIDOR ?? 'http://localhost:3000'
export const CONTRASENYA_PROVA = 'Prova1234'

// Un nom nou a cada prova (els noms dels comptes no es poden repetir), de 20 caràcters com a molt.
export function nomUnic(prefix) {
  return `${prefix.slice(0, 12)}${Date.now() % 100000000}`.slice(0, 20)
}

// Crea el compte i retorna { nom, token, usuari }. Si el nom ja existeix, hi inicia sessió.
export async function crearCompte(prefix, { nom = nomUnic(prefix) } = {}) {
  for (const ruta of ['/api/auth/registre', '/api/auth/login']) {
    const resposta = await fetch(`${URL_SERVIDOR}${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nom, contrasenya: CONTRASENYA_PROVA })
    })
    const dades = await resposta.json()
    if (resposta.ok) return { nom: dades.usuari.nom, token: dades.token, usuari: dades.usuari }
    if (dades.codigo !== 'USUARI_EXISTENT') throw new Error(`No s'ha pogut crear el compte ${nom}: ${dades.error}`)
  }
  throw new Error(`No s'ha pogut entrar amb el compte ${nom}`)
}
