<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRuletaStore } from '@/stores/ruleta'
import { useSesionStore } from '@/stores/sesion'
import { apostar, sentarse } from '@/services/ruleta'
import { eventBus } from '@/services/eventBus'
import { NUMEROS, IMPORTES, APUESTA_MAXIMA, colorDe, describir, validar } from '@/data/ruleta'

// Panel de apuestas de la ruleta (JAN-09). Sale al sentarte en la mesa (zona 'roulette').
const ruleta = useRuletaStore()
const sesion = useSesionStore()

// ── Sentarse y levantarse ──
let levantarse = () => {}
onMounted(() => {
  levantarse = sentarse()
})
onUnmounted(() => {
  levantarse()
  eventBus.emit('teclat:bloquejar', false) // por si te vas con el cursor en el importe
})

// ── Cuenta atrás ──
// `ahora` se actualiza 4 veces por segundo; los segundos salen de fiFase - ahora.
const ahora = ref(Date.now())
const reloj = setInterval(() => (ahora.value = Date.now()), 250)
onUnmounted(() => clearInterval(reloj))

const segundos = computed(() => {
  const fin = ruleta.estado?.fiFase ?? 0
  return Math.max(0, Math.ceil((fin - ahora.value) / 1000))
})

const TEXTO_FASE = {
  apostes: 'Apostes obertes',
  girant: 'La ruleta gira…',
  resultat: 'Resultat',
}

// ── La apuesta que estoy preparando ──
const seleccion = ref(null) // { tipus, valor }
const cantidad = ref(10)
const enviando = ref(false)
const error = ref('')

function elegir(tipus, valor) {
  seleccion.value = { tipus, valor }
  error.value = ''
}

function esElegida(tipus, valor) {
  return seleccion.value?.tipus === tipus && seleccion.value?.valor === valor
}

const errorApuesta = computed(() => {
  if (!seleccion.value) return 'Tria a què vols apostar.'
  return validar({ ...seleccion.value, quantitat: cantidad.value }, sesion.saldo)
})

async function enviar() {
  if (enviando.value || errorApuesta.value || !ruleta.puedoApostar) return
  enviando.value = true
  error.value = ''
  const resultado = await apostar({ ...seleccion.value, quantitat: cantidad.value })
  enviando.value = false
  if (!resultado.ok) error.value = resultado.error
}

// Mientras escribes el importe, Phaser no debe moverte (igual que en el chat, JAN-07).
const bloquearTeclado = (si) => eventBus.emit('teclat:bloquejar', si)

// ── Lo que se ve de la ronda ──
const apuestasMesa = computed(() => ruleta.estado?.apostes ?? [])
const miTotal = computed(() => ruleta.totalDe(sesion.id))
const resultado = computed(() => (ruleta.fase === 'resultat' ? ruleta.estado.resultat : null))
const mio = computed(() =>
  ruleta.miResultado?.ronda === ruleta.estado?.ronda ? ruleta.miResultado : null,
)
</script>

<template>
  <section class="ruleta" aria-labelledby="titol-ruleta">
    <header class="ruleta__cap">
      <h2 id="titol-ruleta" class="ruleta__titol">
        <span aria-hidden="true">🎡</span> Ruleta
        <span v-if="ruleta.estado" class="ruleta__ronda">ronda {{ ruleta.estado.ronda }}</span>
      </h2>
      <!-- aria-live solo en el cambio de fase: la cuenta atrás no se lee cada segundo -->
      <p v-if="ruleta.fase" class="ruleta__fase" :class="`ruleta__fase--${ruleta.fase}`">
        <span aria-live="polite">{{ TEXTO_FASE[ruleta.fase] }}</span>
        <span v-if="ruleta.fase === 'apostes'" class="ruleta__segons">{{ segundos }} s</span>
      </p>
    </header>

    <p v-if="!ruleta.estado" class="buit">Seient a la taula…</p>

    <template v-else>
      <!-- Resultado de la ronda -->
      <div v-if="resultado" class="resultat" role="status">
        <p class="resultat__numero" :class="`num--${resultado.color}`">
          {{ resultado.numero }}
          <span class="resultat__color">{{ resultado.color }}</span>
        </p>
        <p v-if="mio && mio.premio > 0" class="resultat__meu resultat__meu--guany">
          Has guanyat {{ mio.premio.toLocaleString('ca') }} fitxes!
        </p>
        <p v-else-if="mio" class="resultat__meu resultat__meu--perdua">
          Has perdut {{ mio.apostado.toLocaleString('ca') }} fitxes.
        </p>
        <p class="resultat__saldo">Saldo: {{ sesion.saldo.toLocaleString('ca') }} 🪙</p>
      </div>

      <!-- Formulario de apuesta: se bloquea entero fuera de la fase de apuestas -->
      <form class="aposta" @submit.prevent="enviar">
        <fieldset :disabled="!ruleta.puedoApostar || enviando" class="aposta__camps">
          <legend class="sr-only">La teva aposta</legend>

          <div class="aposta__grup" role="group" aria-label="Color i parell o senar">
            <button
              type="button"
              class="opcio opcio--vermell"
              :aria-pressed="esElegida('color', 'vermell')"
              @click="elegir('color', 'vermell')"
            >
              Vermell
            </button>
            <button
              type="button"
              class="opcio opcio--negre"
              :aria-pressed="esElegida('color', 'negre')"
              @click="elegir('color', 'negre')"
            >
              Negre
            </button>
            <button
              type="button"
              class="opcio"
              :aria-pressed="esElegida('paritat', 'parell')"
              @click="elegir('paritat', 'parell')"
            >
              Parell
            </button>
            <button
              type="button"
              class="opcio"
              :aria-pressed="esElegida('paritat', 'senar')"
              @click="elegir('paritat', 'senar')"
            >
              Senar
            </button>
          </div>

          <div class="numeros" role="group" aria-label="Número">
            <button
              v-for="n in NUMEROS"
              :key="n"
              type="button"
              class="numero"
              :class="`num--${colorDe(n)}`"
              :aria-pressed="esElegida('numero', n)"
              :aria-label="`Número ${n}`"
              @click="elegir('numero', n)"
            >
              {{ n }}
            </button>
          </div>

          <div class="aposta__import">
            <span class="aposta__etiqueta">Fitxes:</span>
            <button
              v-for="importe in IMPORTES"
              :key="importe"
              type="button"
              class="fitxa"
              :aria-pressed="cantidad === importe"
              @click="cantidad = importe"
            >
              {{ importe }}
            </button>
            <label class="sr-only" for="ruleta-import">Fitxes a apostar</label>
            <input
              id="ruleta-import"
              v-model.number="cantidad"
              class="aposta__input"
              type="number"
              min="1"
              :max="APUESTA_MAXIMA"
              @focus="bloquearTeclado(true)"
              @blur="bloquearTeclado(false)"
              @keydown.esc="$event.target.blur()"
            />
          </div>

          <button type="submit" class="aposta__enviar" :disabled="!!errorApuesta">
            {{
              seleccion
                ? `Aposta ${cantidad} a ${describir(seleccion).toLowerCase()}`
                : 'Tria una aposta'
            }}
          </button>
        </fieldset>
        <p v-if="error" class="aposta__error" role="alert">{{ error }}</p>
        <p v-else-if="ruleta.puedoApostar && seleccion && errorApuesta" class="aposta__avis">
          {{ errorApuesta }}
        </p>
      </form>

      <!-- Apuestas de la mesa (las mías y las de los demás) -->
      <h3 class="subtitol">
        Apostes de la taula
        <span v-if="miTotal" class="subtitol__meu">· tu: {{ miTotal }} 🪙</span>
      </h3>
      <ul v-if="apuestasMesa.length" class="apostes">
        <li
          v-for="(a, i) in apuestasMesa"
          :key="i"
          class="aposta-fila"
          :class="{ 'aposta-fila--meva': a.jugadorId === sesion.id }"
        >
          <span class="aposta-fila__nom" :style="{ color: a.color }">{{ a.nombre }}</span>
          <span>{{ describir(a) }}</span>
          <span class="aposta-fila__import">{{ a.quantitat }} 🪙</span>
        </li>
      </ul>
      <p v-else class="buit">Ningú no ha apostat encara.</p>
    </template>
  </section>
</template>

<style scoped>
.ruleta {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  background: var(--color-surface);
  border: 2px solid var(--color-gold);
  border-radius: var(--radius-md);
}

.ruleta__cap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.ruleta__titol {
  margin: 0;
  font-size: var(--font-size-md);
}

.ruleta__ronda {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  font-weight: 400;
}

.ruleta__fase {
  display: flex;
  gap: var(--space-2);
  margin: 0;
  padding: var(--space-1) var(--space-3);
  border-radius: 999px;
  background: var(--color-surface-raised);
  font-weight: 700;
}

.ruleta__fase--apostes {
  color: #4ade80;
}

.ruleta__fase--girant {
  color: var(--color-gold-light);
}

.ruleta__segons {
  font-family: var(--font-pixel);
  font-size: var(--font-size-sm);
}

.resultat {
  padding: var(--space-3);
  background: var(--color-bg);
  border-radius: var(--radius-sm);
  text-align: center;
}

.resultat p {
  margin: 0;
}

.resultat__numero {
  display: inline-flex;
  align-items: baseline;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-4);
  border-radius: var(--radius-sm);
  font-family: var(--font-pixel);
  font-size: var(--font-size-xl);
}

.resultat__color {
  font-family: var(--font-body);
  font-size: var(--font-size-sm);
}

.resultat__meu {
  margin-top: var(--space-2) !important;
  font-weight: 700;
}

.resultat__meu--guany {
  color: #4ade80;
}

.resultat__meu--perdua {
  color: var(--color-red-light);
}

.resultat__saldo {
  color: var(--color-text-muted);
}

.aposta__camps {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  border: none;
}

.aposta__camps:disabled {
  opacity: 0.5;
}

.aposta__grup {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-2);
}

.numeros {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(2.25rem, 1fr));
  gap: var(--space-1);
}

.opcio,
.numero,
.fitxa {
  padding: var(--space-2) 0;
  border: 2px solid transparent;
  border-radius: var(--radius-sm);
  background: var(--color-surface-raised);
  color: var(--color-text);
  font-family: var(--font-body);
  font-weight: 700;
  cursor: pointer;
}

.fitxa {
  padding: var(--space-1) var(--space-2);
}

/* Elegida: borde dorado (no solo color, también el grosor) */
.opcio[aria-pressed='true'],
.numero[aria-pressed='true'],
.fitxa[aria-pressed='true'] {
  border-color: var(--color-gold-light);
  box-shadow: 0 0 0 2px var(--color-gold);
}

.num--vermell,
.opcio--vermell {
  background: var(--color-red);
}

.num--negre,
.opcio--negre {
  background: #111;
}

.num--verd {
  background: var(--color-felt);
}

.aposta__import {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.aposta__etiqueta {
  color: var(--color-text-muted);
}

.aposta__input {
  width: 5rem;
  padding: var(--space-1) var(--space-2);
  background: var(--color-bg);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text);
  font: inherit;
}

.aposta__enviar {
  padding: var(--space-2) var(--space-3);
  background: var(--color-gold);
  border: none;
  border-radius: var(--radius-sm);
  color: var(--color-text-on-gold);
  font-family: var(--font-body);
  font-weight: 700;
  cursor: pointer;
}

.aposta__enviar:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.aposta__error {
  margin: var(--space-2) 0 0;
  color: var(--color-red-light);
}

.aposta__avis {
  margin: var(--space-2) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.subtitol {
  margin: 0;
  font-size: var(--font-size-sm);
}

.subtitol__meu {
  color: var(--color-gold-light);
}

.apostes {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  max-height: 160px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
  font-size: var(--font-size-sm);
}

.aposta-fila {
  display: grid;
  grid-template-columns: 1fr auto auto;
  gap: var(--space-3);
  padding: var(--space-1) var(--space-2);
  background: var(--color-surface-raised);
  border-radius: var(--radius-sm);
}

.aposta-fila--meva {
  outline: 1px solid var(--color-gold);
}

.aposta-fila__nom {
  font-weight: 700;
}

.aposta-fila__import {
  color: var(--color-gold-light);
}

.buit {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
