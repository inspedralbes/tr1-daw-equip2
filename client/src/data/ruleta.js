// Reglas de la ruleta (JAN-09): ruleta europea, números del 0 al 36.
// Son las mismas que tendrá que usar el servidor (MIG-09): el cliente solo las usa para
// pintar (colores, qué apuestas hay) y la simulación. Quien decide quién gana es el servidor.

export const NUMEROS = Array.from({ length: 37 }, (_, n) => n) // 0..36

const ROJOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])

// 'verd' (el 0), 'vermell' o 'negre'
export function colorDe(numero) {
  if (numero === 0) return 'verd'
  return ROJOS.has(numero) ? 'vermell' : 'negre'
}

// Tipos de apuesta (los nombres de los campos, en catalán como el resto del protocolo:
// { tipus, valor, quantitat }). `paga`: cuántas veces lo apostado te devuelven si ganas (incluye lo apostado).
export const TIPOS = {
  numero: { nombre: 'Número', paga: 36 }, // 35 a 1
  color: { nombre: 'Color', paga: 2 }, // 1 a 1
  paritat: { nombre: 'Parell / senar', paga: 2 }, // 1 a 1
}

export const IMPORTES = [1, 5, 10, 25, 100] // fichas rápidas
export const APUESTA_MAXIMA = 100 // la misma que la tragaperras (MIG-08)

// ¿Gana esta apuesta con este número? El 0 hace perder color y paridad.
export function gana({ tipus, valor }, numero) {
  if (tipus === 'numero') return valor === numero
  if (numero === 0) return false
  if (tipus === 'color') return valor === colorDe(numero)
  if (tipus === 'paritat') return valor === (numero % 2 === 0 ? 'parell' : 'senar')
  return false
}

// Fichas que te devuelven (0 si pierdes).
export function premio(apuesta, numero) {
  return gana(apuesta, numero) ? apuesta.quantitat * TIPOS[apuesta.tipus].paga : 0
}

// Texto para enseñar una apuesta: «17», «Vermell», «Parell»
export function describir({ tipus, valor }) {
  if (tipus === 'numero') return `Número ${valor}`
  return valor.charAt(0).toUpperCase() + valor.slice(1)
}

// ¿Es una apuesta bien formada? Devuelve el error o null.
export function validar({ tipus, valor, quantitat }, saldo) {
  if (!TIPOS[tipus]) return 'Tria una aposta.'
  if (tipus === 'numero' && !(Number.isInteger(valor) && valor >= 0 && valor <= 36)) {
    return 'Tria un número del 0 al 36.'
  }
  if (tipus === 'color' && !['vermell', 'negre'].includes(valor)) return 'Tria vermell o negre.'
  if (tipus === 'paritat' && !['parell', 'senar'].includes(valor)) return 'Tria parell o senar.'
  if (!Number.isInteger(quantitat) || quantitat < 1 || quantitat > APUESTA_MAXIMA) {
    return `L'aposta ha de ser entre 1 i ${APUESTA_MAXIMA} fitxes.`
  }
  if (quantitat > saldo) return 'No tens prou fitxes.'
  return null
}
