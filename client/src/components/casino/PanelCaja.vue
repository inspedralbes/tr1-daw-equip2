<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { eventBus } from '@/services/eventBus'
import { reclamarRecargaCaja, consultarRecargaCaja } from '@/services/caja'
import { useSesionStore } from '@/stores/sesion'

const sesion = useSesionStore()
const visible = ref(false)
const esperant = ref(false)
const error = ref('')
const resultat = ref('')

// Estat de la disponibilitat de la recàrrega(RIC-10).
const disponible = ref(false)
const tempsRestant = ref(0)
let temporitzador = null

// Convertim els mil·lisegons en hores i minuts.
const tempsFormatat = computed(() => {
  const minutsTotals = Math.ceil(tempsRestant.value / 60000)
  const hores = Math.floor(minutsTotals / 60)
  const minuts = minutsTotals % 60

  return `${hores} h ${minuts} min`
})

function obrir() {
  if (visible.value) return

  visible.value = true
  error.value = ''
  resultat.value = ''
  tempsRestant.value = 0
  eventBus.emit('controls:bloquear', true)

  consultarEstat ()
}

function tancar() {
  if (esperant.value) return
  aturarTemporitzador()
  visible.value = false
  eventBus.emit('controls:bloquear', false)
}

// Aturem el temporitzador quan es tanca la caixa.
function aturarTemporitzador() {
  clearInterval(temporitzador)
  temporitzador = null
}

// Consultem l'estat real de la recàrrega al servidor(RIC-10).
async function consultarEstat() {
  aturarTemporitzador()
  disponible.value = false
  esperant.value = true

  const resposta = await consultarRecargaCaja()

  if (!visible.value) {
    esperant.value = false
    return
  }

  if (resposta.ok) {
    sesion.actualitzarSaldo(resposta.saldo)
    disponible.value = resposta.disponible
    tempsRestant.value = resposta.tempsRestant

    // Actualitzem el temps restant cada segon.
    if (tempsRestant.value > 0) {
      const fiEspera = Date.now() + tempsRestant.value

      temporitzador = setInterval(() => {
        tempsRestant.value = Math.max(0, fiEspera - Date.now())

        if (tempsRestant.value === 0) {
          consultarEstat()
        }
      }, 1000)
    }
  } else {
    error.value = resposta.error
  }

  esperant.value = false
}

async function reclamar() {
  if (esperant.value || !disponible.value) return

  esperant.value = true
  error.value = ''
  resultat.value = ''

  const resposta = await reclamarRecargaCaja()
  if (resposta.ok) {
    sesion.actualitzarSaldo(resposta.saldo)
    resultat.value = `Has rebut ${resposta.fichas} fitxes.`
    eventBus.emit('so:reproduir', 'fitxes')
  } else {
    error.value = resposta.error
  }

  esperant.value = false

  // Tornem a consultar l'estat de la recàrrega después de reclamar-la(Ric-10).
  await consultarEstat()
}

onMounted(() => eventBus.on('caja:obrir', obrir))
onUnmounted(() => {
  visible.value = false
  aturarTemporitzador()
  eventBus.off('caja:obrir', obrir)
  eventBus.emit('controls:bloquear', false)
})
</script>

<template>
  <div v-if="visible" class="caja__fons" @click.self="tancar">
    <section class="caja" role="dialog" aria-modal="true" aria-labelledby="caja-titol">
      <h2 id="caja-titol">Caixa del casino</h2>
      <p>Recàrrega diària: 200 fitxes. Només disponible si tens menys de 50 fitxes i han passat 24 hores des de l’última recàrrega.</p>
      <p class="caja__saldo">Saldo actual: {{ sesion.saldo.toLocaleString('ca') }} fitxes</p>
      <p v-if="esperant">Comprovant la disponibilitat...</p>
      <p v-else-if="disponible" class="caja__missatge">Recàrrega disponible</p>
      <p v-else-if="tempsRestant > 0">Temps restant: {{ tempsFormatat }}</p>
      <p v-else-if="sesion.saldo >= 50">Necessites tenir menys de 50 fitxes.</p>
      <p v-if="resultat" class="caja__missatge" role="status" aria-live="polite">{{ resultat }}</p>
      <p v-if="error" class="caja__error" role="alert">{{ error }}</p>
      <div class="caja__accions">
        <BaseButton :disabled="esperant || !disponible ||Boolean(resultat)" @click="reclamar">
          {{ esperant ? 'Comprovant…' : 'Reclamar recàrrega' }}
        </BaseButton>
        <BaseButton variant="secondary" :disabled="esperant" @click="tancar">Tancar</BaseButton>
      </div>
    </section>
  </div>
</template>

<style scoped>
.caja__fons {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: var(--space-4);
  background: rgba(0, 0, 0, 0.78);
  backdrop-filter: blur(3px);
}

.caja {
  width: min(440px, 100%);
  padding: var(--space-6);
  color: var(--color-text);
  background: var(--gradient-wine);
  border: 2px solid var(--color-gold);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-gold);
}

.caja h2 {
  margin: 0 0 var(--space-3);
  color: var(--color-gold-light);
  font-family: var(--font-pixel);
  font-size: var(--font-size-md);
}

.caja p {
  line-height: 1.5;
}

.caja__saldo {
  color: var(--color-gold-light);
  font-weight: 700;
}

.caja__missatge {
  color: var(--color-gold-light);
}

.caja__error {
  color: var(--color-red-light);
}

.caja__accions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-top: var(--space-4);
}
</style>
