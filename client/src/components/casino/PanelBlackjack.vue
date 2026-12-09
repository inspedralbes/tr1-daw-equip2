<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { useJugadoresStore } from '@/stores/jugadores'
import { useSesionStore } from '@/stores/sesion'
import { eventBus } from '@/services/eventBus'
import { repartir, demanarCarta, plantarse, doblar, TEXT_RESULTAT } from '@/services/blackjack'

// Panell del blackjack: sense estils encara (només la funció del joc).
// Surt a la zona «blackjack» i, si t'allunyes a mitja mà, es queda fins que l'acabes.
const jugadores = useJugadoresStore()
const sesion = useSesionStore()

const enBlackjack = computed(() => jugadores.buscar(sesion.id)?.zona === 'blackjack')

const taula = ref('blackjack_01')
const aposta = ref(10)
const ma = ref(null)
const esperant = ref(false)
const error = ref('')

const enJoc = computed(() => ma.value !== null && !ma.value.acabada)
const visible = computed(() => enBlackjack.value || enJoc.value)

async function fer(jugada) {
  if (esperant.value) return
  esperant.value = true
  error.value = ''
  const resultat = await jugada()
  esperant.value = false
  if (resultat.ok) ma.value = resultat.ma
  else error.value = resultat.error
}

const comencar = () => fer(() => repartir(taula.value, aposta.value))
const carta = () => fer(demanarCarta)
const plantar = () => fer(plantarse)
const doblarAposta = () => fer(doblar)

// 'A♠ 10♥ 🂠' (🂠 = la carta del crupier que encara no es veu)
function textCartes(cartes) {
  return cartes.map((c) => (c.amagada ? '🂠' : `${c.valor}${c.pal}`)).join(' ')
}

// Mentre escrius l'aposta, Phaser no t'ha de moure (com al xat, JAN-07).
const bloquejarTeclat = (si) => eventBus.emit('teclat:bloquejar', si)
onUnmounted(() => bloquejarTeclat(false))
</script>

<template>
  <section v-if="visible" aria-labelledby="titol-blackjack">
    <h2 id="titol-blackjack">🃏 Blackjack</h2>
    <p>Saldo: {{ sesion.saldo.toLocaleString('ca') }} fitxes</p>

    <!-- Nova mà: taula i aposta -->
    <form v-if="!enJoc" @submit.prevent="comencar">
      <label>
        Taula
        <select v-model="taula" :disabled="esperant">
          <option value="blackjack_01">Taula 1</option>
          <option value="blackjack_02">Taula 2</option>
        </select>
      </label>
      <label>
        Aposta
        <input
          v-model.number="aposta"
          type="number"
          min="1"
          max="100"
          :disabled="esperant"
          @focus="bloquejarTeclat(true)"
          @blur="bloquejarTeclat(false)"
          @keydown.esc="$event.target.blur()"
        />
      </label>
      <button type="submit" :disabled="esperant || !enBlackjack">
        {{ ma ? 'Una altra mà' : 'Reparteix' }}
      </button>
    </form>

    <!-- La mà -->
    <div v-if="ma" aria-live="polite">
      <p>
        Crupier: {{ textCartes(ma.crupier) }}
        <span v-if="ma.puntsCrupier">({{ ma.puntsCrupier }})</span>
      </p>
      <p>Tu: {{ textCartes(ma.jugador) }} ({{ ma.puntsJugador }}) · aposta {{ ma.aposta }}</p>

      <div v-if="enJoc">
        <button type="button" :disabled="esperant" @click="carta">Carta</button>
        <button type="button" :disabled="esperant" @click="plantar">Em planto</button>
        <button v-if="ma.potDoblar" type="button" :disabled="esperant" @click="doblarAposta">
          Doblar
        </button>
      </div>

      <p v-else role="status">
        {{ TEXT_RESULTAT[ma.resultat] }}
        <template v-if="ma.premi">Cobres {{ ma.premi }} fitxes.</template>
      </p>
    </div>

    <p v-if="error" role="alert">{{ error }}</p>
  </section>
</template>
