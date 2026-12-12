<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { useJugadoresStore } from '@/stores/jugadores'
import { useSesionStore } from '@/stores/sesion'
import { eventBus } from '@/services/eventBus'
import { repartir, demanarCarta, plantarse, doblar, TEXT_RESULTAT } from '@/services/blackjack'

// Panell del blackjack: una taula amb el tapet, les cartes i les fitxes.
// Surt a la zona «blackjack» i, si t'allunyes a mitja mà, es queda fins que l'acabes.
const jugadores = useJugadoresStore()
const sesion = useSesionStore()

const TAULES = [
  { id: 'blackjack_01', nom: 'Taula 1' },
  { id: 'blackjack_02', nom: 'Taula 2' },
]
const FITXES = [5, 10, 25, 50, 100]

const enBlackjack = computed(() => jugadores.buscar(sesion.id)?.zona === 'blackjack')

const taula = ref('blackjack_01')
const aposta = ref(10)
const ma = ref(sesion.manoBlackjack)
const esperant = ref(false)
const error = ref('')

watch(() => sesion.manoBlackjack, (maRecuperada) => {
  ma.value = maRecuperada
})

const enJoc = computed(() => ma.value !== null && !ma.value.acabada)
const visible = computed(() => enBlackjack.value || enJoc.value)

async function fer(jugada, so) {
  if (esperant.value) return
  esperant.value = true
  error.value = ''
  const resultat = await jugada()
  esperant.value = false
  if (resultat.ok) {
    ma.value = resultat.ma
    sesion.manoBlackjack = resultat.ma
    if (so) {
      eventBus.emit('so:reproduir', so)
    }
    // Reproduïm el so segons el resultat de la mà
    if (ma.value.acabada) {
        if (ma.value.resultat === 'guanya' ||
            ma.value.resultat === 'blackjack') {
            eventBus.emit('so:reproduir', 'premi')
        } else if (ma.value.resultat === 'empat') {
            eventBus.emit('so:reproduir', 'empat')
        } else {
            eventBus.emit('so:reproduir', 'perdua')
        }
    }
  }
  else error.value = resultat.error
}

const comencar = () => fer(() => repartir(taula.value, aposta.value), 'barallar')
const carta = () => fer(demanarCarta, 'blackjack')
const plantar = () => fer(plantarse)
const doblarAposta = () => fer(doblar, 'blackjack')

// 'A♠ 10♥ 🂠' (🂠 = la carta del crupier que encara no es veu). Per al lector de pantalla.
function textCartes(cartes) {
  return cartes.map((c) => (c.amagada ? '🂠' : `${c.valor}${c.pal}`)).join(' ')
}

// Cors i diamants, en vermell
const esVermella = (c) => c.pal === '♥' || c.pal === '♦'

// La clau canvia quan la carta amagada es gira: així torna a fer l'animació
const clauCarta = (c, i) => `${i}-${c.amagada ? 'amagada' : c.valor + c.pal}`

// Guanyar (o blackjack) en daurat, empatar en neutre i perdre en vermell
const classeResultat = computed(() => {
  const r = ma.value?.resultat
  if (r === 'blackjack' || r === 'guanya') return 'bj__resultat--guanya'
  if (r === 'empat') return 'bj__resultat--empat'
  return 'bj__resultat--perd'
})

// Mentre escrius l'aposta, Phaser no t'ha de moure (com al xat, JAN-07).
const bloquejarTeclat = (si) => eventBus.emit('teclat:bloquejar', si)
onUnmounted(() => bloquejarTeclat(false))
</script>

<template>
  <section v-if="visible" class="bj" aria-labelledby="titol-blackjack">
    <header class="bj__cap">
      <h2 id="titol-blackjack" class="bj__titol">Blackjack</h2>
      <div class="bj__taules" role="radiogroup" aria-label="Taula">
        <button
          v-for="t in TAULES"
          :key="t.id"
          type="button"
          role="radio"
          class="bj__taula"
          :aria-checked="taula === t.id"
          :disabled="esperant || enJoc"
          @click="taula = t.id"
        >
          {{ t.nom }}
        </button>
      </div>
    </header>

    <!-- Resum per al lector de pantalla (les cartes de sota són només dibuix) -->
    <p v-if="ma" class="sr-only" aria-live="polite">
      Crupier: {{ textCartes(ma.crupier) }}
      <template v-if="ma.puntsCrupier">({{ ma.puntsCrupier }})</template>.
      Tu: {{ textCartes(ma.jugador) }} ({{ ma.puntsJugador }}), aposta {{ ma.aposta }}.
    </p>

    <!-- El tapet: el crupier a dalt i tu a baix, com a la taula de veritat -->
    <div class="bj__tapet" aria-hidden="true">
      <div class="bj__ma">
        <p class="bj__qui">
          Crupier
          <span
            v-if="ma?.puntsCrupier"
            class="bj__punts"
            :class="{ 'bj__punts--passat': ma.puntsCrupier > 21 }"
          >{{ ma.puntsCrupier }}</span>
        </p>
        <TransitionGroup v-if="ma" tag="ol" name="carta" class="bj__cartes">
          <li
            v-for="(c, i) in ma.crupier"
            :key="clauCarta(c, i)"
            class="carta"
            :class="{ 'carta--amagada': c.amagada, 'carta--vermella': esVermella(c) }"
          >
            <template v-if="!c.amagada">
              <span class="carta__valor">{{ c.valor }}</span>
              <span class="carta__pal">{{ c.pal }}</span>
            </template>
          </li>
        </TransitionGroup>
        <div v-else class="bj__cartes">
          <span class="carta carta--buida"></span>
          <span class="carta carta--buida"></span>
        </div>
      </div>

      <p class="bj__lema">El blackjack paga 3 a 2</p>

      <div class="bj__ma">
        <p class="bj__qui">
          Tu
          <span
            v-if="ma"
            class="bj__punts"
            :class="{ 'bj__punts--passat': ma.puntsJugador > 21 }"
          >{{ ma.puntsJugador }}</span>
          <span v-if="ma" class="bj__aposta">aposta {{ ma.aposta }}</span>
        </p>
        <TransitionGroup v-if="ma" tag="ol" name="carta" class="bj__cartes">
          <li
            v-for="(c, i) in ma.jugador"
            :key="clauCarta(c, i)"
            class="carta"
            :class="{ 'carta--vermella': esVermella(c) }"
          >
            <span class="carta__valor">{{ c.valor }}</span>
            <span class="carta__pal">{{ c.pal }}</span>
          </li>
        </TransitionGroup>
        <div v-else class="bj__cartes">
          <span class="carta carta--buida"></span>
          <span class="carta carta--buida"></span>
        </div>
      </div>
    </div>

    <!-- A mitja mà: les jugades -->
    <div v-if="enJoc" class="bj__jugades">
      <BaseButton :disabled="esperant" @click="carta">Carta</BaseButton>
      <BaseButton variant="secondary" :disabled="esperant" @click="plantar">Em planto</BaseButton>
      <BaseButton v-if="ma.potDoblar" variant="secondary" :disabled="esperant" @click="doblarAposta">
        Doblar
      </BaseButton>
    </div>

    <template v-else>
      <!-- La mà acabada: el resultat -->
      <p v-if="ma" class="bj__resultat" :class="classeResultat" role="status">
        {{ TEXT_RESULTAT[ma.resultat] }}
        <template v-if="ma.premi">Cobres {{ ma.premi }} fitxes.</template>
      </p>

      <!-- Nova mà: l'aposta amb fitxes (o escrita) i repartir -->
      <form class="bj__nova" @submit.prevent="comencar">
        <div class="bj__fitxes" role="group" aria-label="Aposta ràpida">
          <button
            v-for="valor in FITXES"
            :key="valor"
            type="button"
            class="fitxa-aposta"
            :class="{ 'fitxa-aposta--triada': aposta === valor }"
            :disabled="esperant || valor > sesion.saldo"
            :aria-pressed="aposta === valor"
            @click="aposta = valor"
          >
            {{ valor }}
          </button>
        </div>
        <label class="bj__etiqueta">
          <span class="sr-only">Aposta</span>
          <input
            v-model.number="aposta"
            class="bj__input"
            type="number"
            min="1"
            max="100"
            :disabled="esperant"
            @focus="bloquejarTeclat(true)"
            @blur="bloquejarTeclat(false)"
            @keydown.esc="$event.target.blur()"
          />
        </label>
        <BaseButton type="submit" :disabled="esperant || !enBlackjack">
          {{ ma ? 'Una altra mà' : 'Reparteix' }}
        </BaseButton>
      </form>
      <p v-if="!enBlackjack" class="bj__avis">Torna a la zona del blackjack per jugar una altra mà.</p>
    </template>

    <p v-if="error" class="bj__error" role="alert">{{ error }}</p>
  </section>
</template>

<style scoped>
/* La taula: tapet verd amb el cantell de fusta i un filet daurat.
   A baix és rodona, com una taula de blackjack (el crupier seu a la part recta) */
.bj {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4) var(--space-6);
  background:
    radial-gradient(rgba(255, 255, 255, 0.035) 1px, transparent 1px) 0 0 / 4px 4px,
    radial-gradient(ellipse at 50% 0%, var(--color-felt-light), var(--color-felt) 55%, var(--color-felt-dark));
  border: 2px solid var(--color-gold-dark);
  border-radius: var(--radius-md) var(--radius-md) 50% 50% / var(--radius-md) var(--radius-md) 18% 18%;
  box-shadow:
    0 0 0 5px #4a2412,
    0 0 0 6px var(--color-gold-dark),
    inset 0 0 40px rgba(0, 0, 0, 0.45),
    0 14px 34px rgba(0, 0, 0, 0.6);
}

.bj__cap {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.bj__titol {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: var(--font-size-md);
  background: var(--gradient-gold);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 2px 0 rgba(0, 0, 0, 0.6));
}

/* Tria de taula: dues pastilles, la triada en daurat */
.bj__taules {
  display: flex;
  padding: 2px;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid var(--color-border-gold);
  border-radius: var(--radius-pill);
}

.bj__taula {
  padding: var(--space-1) var(--space-3);
  background: none;
  border: none;
  border-radius: var(--radius-pill);
  color: var(--color-text-muted);
  font-family: var(--font-body);
  font-size: var(--font-size-sm);
  font-weight: 700;
  cursor: pointer;
}

.bj__taula[aria-checked='true'] {
  background: var(--gradient-gold);
  color: var(--color-text-on-gold);
}

.bj__taula:disabled {
  cursor: not-allowed;
}

.bj__tapet {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.bj__ma {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
}

.bj__qui {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  color: var(--color-gold-light);
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

/* Els punts, en una fitxa daurada; si et passes de 21, en vermell */
.bj__punts {
  min-width: 1.9em;
  padding: 0 var(--space-2);
  background: var(--gradient-gold);
  border-radius: var(--radius-pill);
  color: var(--color-text-on-gold);
  font-family: var(--font-pixel);
  text-align: center;
  text-transform: none;
}

.bj__punts--passat {
  background: var(--color-red);
  color: var(--color-text);
}

.bj__aposta {
  color: var(--color-text-muted);
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
}

/* Les cartes en ventall: cada una tapa una mica l'anterior */
.bj__cartes {
  display: flex;
  justify-content: center;
  min-height: 60px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.carta {
  position: relative;
  display: grid;
  place-items: center;
  width: 42px;
  height: 60px;
  background: linear-gradient(160deg, #ffffff, #efe8d8);
  border: 1px solid #c9bfa8;
  border-radius: 5px;
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.5);
  color: #1d1d1f;
}

.carta + .carta {
  margin-left: -12px;
}

.carta--vermella {
  color: #c0262d;
}

.carta__valor {
  position: absolute;
  top: 2px;
  left: 4px;
  font-size: 0.8rem;
  font-weight: 800;
  line-height: 1;
}

.carta__pal {
  font-size: 1.45rem;
  line-height: 1;
}

/* El revers: granat amb rombes i la vora blanca */
.carta--amagada {
  background:
    repeating-linear-gradient(45deg, transparent 0 5px, rgba(246, 220, 139, 0.25) 5px 6px),
    repeating-linear-gradient(-45deg, var(--color-wine) 0 5px, var(--color-wine-dark) 5px 6px);
  border: 3px solid #f4efe2;
}

/* Abans de repartir: el lloc de les cartes, ratllat al tapet */
.carta--buida {
  background: none;
  border: 1px dashed rgba(246, 220, 139, 0.35);
  box-shadow: none;
}

.carta--buida + .carta--buida {
  margin-left: var(--space-1);
}

/* El lema del tapet, entre filets daurats */
.bj__lema {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  color: rgba(246, 220, 139, 0.75);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.bj__lema::before,
.bj__lema::after {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(246, 220, 139, 0.5), transparent);
}

.bj__jugades,
.bj__nova {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
}

.bj__fitxes {
  display: flex;
  gap: var(--space-1);
}

/* Fitxes de pòquer, com les de l'escurabutxaques */
.fitxa-aposta {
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
  transition:
    transform var(--transition-fast),
    box-shadow var(--transition-fast);
}

.fitxa-aposta:hover:not(:disabled) {
  transform: translateY(-3px) rotate(-8deg);
}

.fitxa-aposta--triada {
  transform: translateY(-4px);
  box-shadow:
    0 0 0 2px var(--color-gold-light),
    0 0 16px rgba(246, 220, 139, 0.7),
    0 4px 8px rgba(0, 0, 0, 0.55);
}

.fitxa-aposta:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.bj__input {
  width: 64px;
  text-align: center;
  font-weight: 700;
}

/* El resultat de la mà, com un cartell */
.bj__resultat {
  margin: 0;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  font-weight: 700;
  text-align: center;
  animation: cartell 0.35s ease-out;
}

.bj__resultat--guanya {
  background: var(--gradient-gold);
  color: var(--color-text-on-gold);
  box-shadow: 0 0 18px rgba(246, 220, 139, 0.55);
}

.bj__resultat--empat {
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid var(--color-border-gold);
  color: var(--color-text);
}

.bj__resultat--perd {
  background: rgba(69, 16, 26, 0.85);
  border: 1px solid var(--color-red-light);
  color: var(--color-red-light);
}

.bj__avis,
.bj__error {
  margin: 0;
  font-size: var(--font-size-sm);
  text-align: center;
}

.bj__avis {
  color: var(--color-text-muted);
}

.bj__error {
  color: var(--color-red-light);
}

/* Cada carta nova arriba lliscant des del crupier i es gira */
.carta-enter-active {
  animation: repartir 0.35s ease-out both;
}

@keyframes repartir {
  from {
    opacity: 0;
    transform: translateY(-28px) rotateY(90deg);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes cartell {
  from {
    opacity: 0;
    transform: scale(0.9);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* Pantalles baixes (portàtil): la taula més petita perquè es vegi el joc a sobre */
@media (max-height: 820px) {
  .bj {
    gap: var(--space-2);
    padding-bottom: var(--space-4);
  }

  .bj__lema {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .carta-enter-active,
  .bj__resultat {
    animation: none;
  }
}
</style>
