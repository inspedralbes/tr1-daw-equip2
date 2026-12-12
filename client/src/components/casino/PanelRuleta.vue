<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { useRuletaStore } from '@/stores/ruleta'
import { useSesionStore } from '@/stores/sesion'
import { apostar, sentarse } from '@/services/ruleta'
import { eventBus } from '@/services/eventBus'
import {
  NUMEROS,
  OPCIONS_APOSTA,
  TIPOS,
  IMPORTES,
  APUESTA_MAXIMA,
  colorDe,
  describir,
  validar,
} from '@/data/ruleta'

const ruleta = useRuletaStore()
const sesion = useSesionStore()
const TIPUS_EXTERNS = ['color', 'paritat', 'meitat', 'dotzena', 'columna']

let aixecar = () => {}
onMounted(() => {
  aixecar = sentarse((missatge) => {
    error.value = missatge
  })
})
onUnmounted(() => {
  aixecar()
  eventBus.emit('teclat:bloquejar', false)
})

const ara = ref(Date.now())
const rellotge = setInterval(() => {
  ara.value = Date.now()
}, 250)
onUnmounted(() => clearInterval(rellotge))

const segons = computed(() => {
  const fi = ruleta.estado?.fiFase ?? 0
  return Math.max(0, Math.ceil((fi - ara.value) / 1000))
})

const TEXT_FASE = {
  apostes: 'Apostes obertes',
  girant: 'La ruleta gira…',
  resultat: 'Resultat',
}

const seleccio = ref(null)
const quantitat = ref(10)
const enviant = ref(false)
const error = ref('')

watch(() => ruleta.estado, (estat) => {
  if (estat) error.value = ''
})

function triar(tipus, valor) {
  seleccio.value = { tipus, valor }
  error.value = ''
}

function esTriada(tipus, valor) {
  return seleccio.value?.tipus === tipus && seleccio.value?.valor === valor
}

const errorAposta = computed(() => {
  if (!seleccio.value) return 'Tria a què vols apostar.'
  return validar({ ...seleccio.value, quantitat: quantitat.value }, sesion.saldo)
})

async function enviar() {
  if (enviant.value || errorAposta.value || !ruleta.puedoApostar) return

  enviant.value = true
  error.value = ''
  try {
    const resposta = await apostar({ ...seleccio.value, quantitat: quantitat.value })
    if (!resposta.ok) {
        error.value = resposta.error
    } else {
        eventBus.emit('so:reproduir', 'aposta')
    }
  } finally {
    enviant.value = false
  }
}

const bloquejarTeclat = (si) => eventBus.emit('teclat:bloquejar', si)
const apostesTaula = computed(() => ruleta.estado?.apostes ?? [])
const totalMeu = computed(() => ruleta.totalDe(sesion.usuarioId))
const resultat = computed(() => (ruleta.fase === 'resultat' ? ruleta.estado.resultat : null))
const resultatMeu = computed(() =>
  ruleta.miResultado?.ronda === ruleta.estado?.ronda ? ruleta.miResultado : null,
)

function posicioNumero(numero) {
  if (numero === 0) return { gridColumn: 1, gridRow: '1 / 4' }
  return {
    gridColumn: Math.ceil(numero / 3) + 1,
    gridRow: 3 - ((numero - 1) % 3),
  }
}
</script>

<template>
  <section class="ruleta" aria-labelledby="titol-ruleta">
    <header class="ruleta__cap">
      <h2 id="titol-ruleta" class="ruleta__titol">
        <span class="ruleta__nom">Ruleta</span>
        <span v-if="ruleta.estado" class="ruleta__ronda">Ronda {{ ruleta.estado.ronda }}</span>
      </h2>
      <p v-if="ruleta.fase" class="ruleta__fase" :class="`ruleta__fase--${ruleta.fase}`">
        <span aria-live="polite">{{ TEXT_FASE[ruleta.fase] }}</span>
        <span
          v-if="ruleta.fase === 'apostes'"
          class="ruleta__segons"
          :class="{ 'ruleta__segons--poc': segons <= 5 }"
        >{{ segons }} s</span>
      </p>
    </header>

    <p v-if="!ruleta.estado" class="buit">Apropa't a una de les taules per jugar.</p>

    <template v-else>
      <div class="marcador">
        <span class="roda" :class="{ 'roda--gira': ruleta.fase === 'girant' }" aria-hidden="true"></span>
        <div v-if="resultat" class="resultat" role="status">
          <p class="resultat__numero">
            <span class="casella" :class="`num--${resultat.color}`">{{ resultat.numero }}</span>
            <span class="resultat__color">{{ resultat.color }}</span>
          </p>
          <p class="resultat__saldo">Saldo: {{ sesion.saldo.toLocaleString('ca') }} 🪙</p>
          <p v-if="resultatMeu && resultatMeu.premio > 0" class="resultat__meu resultat__meu--guany">
            Has guanyat {{ resultatMeu.premio.toLocaleString('ca') }} fitxes!
          </p>
          <p v-else-if="resultatMeu" class="resultat__meu resultat__meu--perdua">
            Has perdut {{ resultatMeu.apostado.toLocaleString('ca') }} fitxes.
          </p>
        </div>
        <p v-else-if="ruleta.fase === 'girant'" class="marcador__text">No va més!</p>
        <p v-else class="marcador__text">Fes la teva aposta</p>
      </div>

      <form class="aposta" @submit.prevent="enviar">
        <fieldset :disabled="!ruleta.puedoApostar || enviant" class="aposta__camps">
          <legend class="sr-only">La teva aposta</legend>
          <div class="numeros" role="group" aria-label="Número">
            <button
              v-for="numero in NUMEROS"
              :key="numero"
              type="button"
              class="numero"
              :class="`num--${colorDe(numero)}`"
              :style="posicioNumero(numero)"
              :aria-pressed="esTriada('numero', numero)"
              :aria-label="`Número ${numero}`"
              @click="triar('numero', numero)"
            >
              {{ numero }}
            </button>
          </div>

          <div class="apostes-externes">
            <div
              v-for="tipus in TIPUS_EXTERNS"
              :key="tipus"
              class="aposta__grup"
              :class="`aposta__grup--${tipus}`"
              role="group"
              :aria-label="TIPOS[tipus].nombre"
            >
              <button
                v-for="opcio in OPCIONS_APOSTA[tipus]"
                :key="opcio.valor"
                type="button"
                class="opcio"
                :class="{
                  'opcio--vermell': tipus === 'color' && opcio.valor === 'vermell',
                  'opcio--negre': tipus === 'color' && opcio.valor === 'negre',
                }"
                :aria-pressed="esTriada(tipus, opcio.valor)"
                @click="triar(tipus, opcio.valor)"
              >
                {{ opcio.etiqueta }}
              </button>
            </div>
          </div>

          <div class="aposta__import" role="group" aria-label="Fitxes">
            <button
              v-for="fitxaValor in IMPORTES"
              :key="fitxaValor"
              type="button"
              class="fitxa"
              :aria-pressed="quantitat === fitxaValor"
              @click="quantitat = fitxaValor"
            >
              {{ fitxaValor }}
            </button>
            <label class="sr-only" for="ruleta-import">Fitxes a apostar</label>
            <input
              id="ruleta-import"
              v-model.number="quantitat"
              class="aposta__input"
              type="number"
              min="1"
              :max="APUESTA_MAXIMA"
              @focus="bloquejarTeclat(true)"
              @blur="bloquejarTeclat(false)"
              @keydown.esc="$event.target.blur()"
            >
          </div>

          <BaseButton type="submit" class="aposta__enviar" :disabled="!!errorAposta">
            {{ seleccio ? `Aposta ${quantitat} a ${describir(seleccio).toLowerCase()}` : 'Tria una aposta' }}
          </BaseButton>
        </fieldset>
        <p v-if="error" class="aposta__error" role="alert">{{ error }}</p>
        <p v-else-if="ruleta.puedoApostar && seleccio && errorAposta" class="aposta__avis">
          {{ errorAposta }}
        </p>
      </form>

      <h3 class="subtitol">
        Apostes de la taula
        <span v-if="totalMeu" class="subtitol__meu">· tu: {{ totalMeu }} 🪙</span>
      </h3>
      <ul v-if="apostesTaula.length" class="apostes">
        <li
          v-for="(aposta, index) in apostesTaula"
          :key="index"
          class="aposta-fila"
          :class="{ 'aposta-fila--meva': aposta.jugadorId === sesion.usuarioId }"
        >
          <span class="aposta-fila__nom" :style="{ color: aposta.color }">{{ aposta.nombre }}</span>
          <span>{{ describir(aposta) }}</span>
          <span class="aposta-fila__import">{{ aposta.quantitat }} 🪙</span>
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
  padding: var(--space-3) var(--space-4) var(--space-4);
  background:
    radial-gradient(rgba(255, 255, 255, 0.035) 1px, transparent 1px) 0 0 / 4px 4px,
    radial-gradient(ellipse at 50% 0%, var(--color-felt-light), var(--color-felt) 55%, var(--color-felt-dark));
  border: 2px solid var(--color-gold-dark);
  border-radius: var(--radius-md);
  box-shadow:
    0 0 0 5px #4a2412,
    0 0 0 6px var(--color-gold-dark),
    inset 0 0 40px rgba(0, 0, 0, 0.45),
    0 14px 34px rgba(0, 0, 0, 0.6);
}

.ruleta__cap,
.ruleta__titol,
.ruleta__fase,
.marcador,
.resultat__numero {
  display: flex;
  align-items: center;
}

.ruleta__cap {
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-2);
}

.ruleta__titol {
  gap: var(--space-2);
  margin: 0;
}

.ruleta__nom {
  font-family: var(--font-pixel);
  font-size: var(--font-size-md);
  background: var(--gradient-gold);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 2px 0 rgba(0, 0, 0, 0.6));
}

.ruleta__ronda,
.resultat__saldo,
.buit {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.ruleta__fase {
  gap: var(--space-2);
  margin: 0;
  padding: var(--space-1) var(--space-3);
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid var(--color-border-gold);
  border-radius: var(--radius-pill);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.ruleta__fase--apostes {
  color: #4ade80;
}

.ruleta__fase--girant {
  color: var(--color-gold-light);
}

.ruleta__segons {
  min-width: 2.6em;
  padding: 0 var(--space-2);
  background: var(--gradient-gold);
  border-radius: var(--radius-pill);
  color: var(--color-text-on-gold);
  font-family: var(--font-pixel);
  text-align: center;
}

.ruleta__segons--poc {
  background: var(--color-red);
  color: var(--color-text);
}

.marcador {
  gap: var(--space-3);
  min-height: 72px;
  padding: var(--space-2) var(--space-3);
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(246, 220, 139, 0.2);
  border-radius: var(--radius-sm);
}

.marcador__text {
  margin: 0;
  color: var(--color-gold-light);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.roda {
  flex: none;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background:
    radial-gradient(circle, var(--color-gold-light) 0 12%, #2a1408 13% 30%, var(--color-gold-dark) 31% 34%, transparent 35%),
    conic-gradient(var(--color-felt-light) 0 9.73deg, transparent 9.73deg),
    repeating-conic-gradient(var(--color-red) 0 9.73deg, #111 9.73deg 19.46deg);
  box-shadow: 0 0 0 3px #4a2412, 0 0 0 4px var(--color-gold-dark), 0 4px 10px rgba(0, 0, 0, 0.5);
}

.roda--gira {
  animation: girar 1.1s linear infinite;
}

.resultat {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1) var(--space-2);
}

.resultat p {
  margin: 0;
}

.resultat__numero {
  gap: var(--space-2);
}

.casella {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 2px solid #f4efe2;
  border-radius: 50%;
  box-shadow: 0 0 14px rgba(246, 220, 139, 0.55);
  color: #fff;
  font-family: var(--font-pixel);
  font-size: var(--font-size-md);
  animation: cartell 0.35s ease-out;
}

.resultat__color {
  color: var(--color-text);
  font-weight: 700;
  text-transform: capitalize;
}

.resultat__meu {
  flex-basis: 100%;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  font-weight: 700;
  text-align: center;
  animation: cartell 0.35s ease-out;
}

.resultat__meu--guany {
  background: var(--gradient-gold);
  color: var(--color-text-on-gold);
}

.resultat__meu--perdua {
  background: rgba(69, 16, 26, 0.85);
  border: 1px solid var(--color-red-light);
  color: var(--color-red-light);
}

.aposta__camps {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: none;
}

.aposta__camps:disabled {
  opacity: 0.55;
}

.aposta__camps:disabled button {
  cursor: not-allowed;
}

.numeros {
  display: grid;
  grid-template-columns: 1.3fr repeat(12, 1fr);
  grid-template-rows: repeat(3, 28px);
  gap: 2px;
  padding: 3px;
  border: 1px solid rgba(246, 220, 139, 0.45);
  border-radius: var(--radius-sm);
}

.numero,
.opcio {
  border: 1px solid rgba(246, 220, 139, 0.35);
  border-radius: 3px;
  color: #fff;
  font-family: var(--font-body);
  font-weight: 800;
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.6);
  cursor: pointer;
  transition: transform var(--transition-fast), box-shadow var(--transition-fast);
}

.numero {
  padding: 0;
  font-size: 0.72rem;
}

.numero.num--verd {
  border-radius: 14px 3px 3px 14px;
}

.num--vermell {
  background: var(--color-red);
}

.num--negre {
  background: #141414;
}

.num--verd {
  background: var(--color-felt-light);
}

/* Apostes de fora del tapet, en files:
   vermell i negre / parell, senar, 1-18 i 19-36 / dotzenes / columnes */
.apostes-externes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px var(--space-2);
}

/* cada grup té tantes columnes com opcions (abans eren 3 sempre i no hi cabia el text) */
.aposta__grup {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 2px;
}

.aposta__grup--color,
.aposta__grup--dotzena,
.aposta__grup--columna {
  grid-column: 1 / -1;
}

.opcio {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: var(--space-2) 2px;
  background: rgba(0, 0, 0, 0.25);
  font-size: var(--font-size-sm);
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.opcio--vermell {
  background: var(--color-red);
}

.opcio--negre {
  background: #141414;
}

.numero[aria-pressed='true'],
.opcio[aria-pressed='true'] {
  position: relative;
  z-index: 1;
  transform: scale(1.08);
  box-shadow: 0 0 0 2px var(--color-gold-light), 0 0 12px rgba(246, 220, 139, 0.8);
}

.aposta__import {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
}

.fitxa {
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  font-family: var(--font-body);
  font-weight: 800;
  font-size: 0.72rem;
  color: var(--color-text-on-gold);
  background:
    radial-gradient(circle, var(--color-gold-light) 0 46%, var(--color-gold-dark) 47% 52%, transparent 53%),
    repeating-conic-gradient(#f4efe2 0 15deg, #1d5c3d 15deg 45deg);
  box-shadow: 0 0 0 2px #0b2a1c, 0 3px 6px rgba(0, 0, 0, 0.55);
  transition: transform var(--transition-fast), box-shadow var(--transition-fast);
}

.fitxa[aria-pressed='true'] {
  transform: translateY(-4px);
  box-shadow: 0 0 0 2px var(--color-gold-light), 0 0 16px rgba(246, 220, 139, 0.7);
}

.aposta__input {
  width: 64px;
  margin-left: var(--space-2);
  text-align: center;
  font-weight: 700;
}

.aposta__enviar {
  width: 100%;
}

.aposta__error,
.aposta__avis {
  margin: var(--space-2) 0 0;
  font-size: var(--font-size-sm);
  text-align: center;
}

.aposta__error {
  color: var(--color-red-light);
}

.aposta__avis {
  color: var(--color-text-muted);
}

.subtitol {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  color: rgba(246, 220, 139, 0.75);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  white-space: nowrap;
}

.subtitol::before,
.subtitol::after {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(246, 220, 139, 0.5), transparent);
}

.subtitol__meu {
  color: var(--color-gold-light);
  letter-spacing: 0.04em;
}

.apostes {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  max-height: 120px;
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
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(246, 220, 139, 0.15);
  border-radius: var(--radius-sm);
}

.aposta-fila--meva {
  border-color: var(--color-gold);
  box-shadow: inset 3px 0 0 var(--color-gold);
}

.aposta-fila__nom {
  overflow: hidden;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.aposta-fila__import {
  color: var(--color-gold-light);
  font-weight: 700;
}

.buit {
  margin: 0;
  text-align: center;
}

@keyframes girar {
  to { transform: rotate(1turn); }
}

@keyframes cartell {
  from { opacity: 0; transform: scale(0.85); }
  to { opacity: 1; transform: none; }
}

@media (max-height: 820px) {
  .ruleta { gap: var(--space-2); }
  .marcador { min-height: 60px; }
  .roda { width: 40px; height: 40px; }
  .numeros { grid-template-rows: repeat(3, 24px); }
  .apostes { max-height: 64px; }
}

@media (max-width: 520px) {
  .numeros { grid-template-rows: repeat(3, 22px); }
  .opcio { font-size: 0.65rem; }
}

@media (prefers-reduced-motion: reduce) {
  .roda--gira,
  .casella,
  .resultat__meu { animation: none; }
}
</style>
