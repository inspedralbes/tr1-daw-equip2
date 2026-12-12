// Reglas de la ruleta (JAN-09): ruleta europea, números del 0 al 36.
// Son las mismas que usa el servidor (server/sockets/ruleta.js, MIG-09): el cliente solo las usa
// para pintar (colores, qué apuestas hay) y avisar antes de enviar. Quien decide quién gana es el servidor.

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
  meitat: { nombre: 'Meitat', paga: 2 }, // 1 a 1
  dotzena: { nombre: 'Dotzena', paga: 3 }, // 2 a 1
  columna: { nombre: 'Columna', paga: 3 }, // 2 a 1
}

export const OPCIONS_APOSTA = {
  numero: NUMEROS.map((valor) => ({ valor, etiqueta: String(valor) })),
  color: [
    { valor: 'vermell', etiqueta: 'Vermell' },
    { valor: 'negre', etiqueta: 'Negre' },
  ],
  paritat: [
    { valor: 'parell', etiqueta: 'Parell' },
    { valor: 'senar', etiqueta: 'Senar' },
  ],
  meitat: [
    { valor: 'baix', etiqueta: '1–18' },
    { valor: 'alt', etiqueta: '19–36' },
  ],
  dotzena: [
    { valor: 1, etiqueta: '1a dotzena' },
    { valor: 2, etiqueta: '2a dotzena' },
    { valor: 3, etiqueta: '3a dotzena' },
  ],
  columna: [
    { valor: 1, etiqueta: '1a columna' },
    { valor: 2, etiqueta: '2a columna' },
    { valor: 3, etiqueta: '3a columna' },
  ],
}

export const IMPORTES = [1, 5, 10, 25, 100] // fichas rápidas
export const APUESTA_MAXIMA = 100 // la misma que la tragaperras (MIG-08)

// Texto para enseñar una apuesta: «17», «Vermell», «Parell»
export function describir({ tipus, valor }) {
  if (tipus === 'numero') return `Número ${valor}`
  return OPCIONS_APOSTA[tipus]?.find((opcio) => opcio.valor === valor)?.etiqueta
    ?? String(valor)
}

// ¿Es una apuesta bien formada? Devuelve el error o null.
export function validar({ tipus, valor, quantitat }, saldo) {
  if (!TIPOS[tipus]) return 'Tria una aposta.'
  if (tipus === 'numero' && !(Number.isInteger(valor) && valor >= 0 && valor <= 36)) {
    return 'Tria un número del 0 al 36.'
  }
  if (tipus === 'color' && !['vermell', 'negre'].includes(valor)) return 'Tria vermell o negre.'
  if (tipus === 'paritat' && !['parell', 'senar'].includes(valor)) return 'Tria parell o senar.'
  if (tipus === 'meitat' && !['baix', 'alt'].includes(valor)) return 'Tria una meitat.'
  if (['dotzena', 'columna'].includes(tipus) && !(Number.isInteger(valor) && valor >= 1 && valor <= 3)) {
    return tipus === 'dotzena' ? 'Tria una dotzena.' : 'Tria una columna.'
  }
  if (!Number.isInteger(quantitat) || quantitat < 1 || quantitat > APUESTA_MAXIMA) {
    return `L'aposta ha de ser entre 1 i ${APUESTA_MAXIMA} fitxes.`
  }
  if (quantitat > saldo) return 'No tens prou fitxes.'
  return null
}
