<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { eventBus } from '@/services/eventBus'
import { CARTA, demanarBeguda } from '@/services/bar'
import { useSesionStore } from '@/stores/sesion'

// Barra del bar: demanes una beguda i la pagues amb fitxes. És simbòlic, no dona cap avantatge.
// S'obre amb la tecla E davant del mostrador (CasinoScene emet 'bar:obrir').
const sesion = useSesionStore()
const visible = ref(false)
const esperant = ref(false)
const error = ref('')
const servida = ref(null) // l'última beguda que t'han servit

function obrir() {
  if (visible.value) return
  visible.value = true
  error.value = ''
  servida.value = null
  eventBus.emit('controls:bloquear', true)
}

function tancar() {
  if (esperant.value) return
  visible.value = false
  eventBus.emit('controls:bloquear', false)
}

async function demanar(beguda) {
  if (esperant.value) return
  esperant.value = true
  error.value = ''
  servida.value = null

  const resposta = await demanarBeguda(beguda.id)
  esperant.value = false
  if (!resposta.ok) {
    error.value = resposta.error
    return
  }

  // El saldo, només el que confirma el servidor
  sesion.actualitzarSaldo(resposta.saldo)
  servida.value = beguda
  eventBus.emit('so:reproduir', 'fitxes')
}

onMounted(() => eventBus.on('bar:obrir', obrir))
onUnmounted(() => {
  visible.value = false
  eventBus.off('bar:obrir', obrir)
  eventBus.emit('controls:bloquear', false)
})
</script>

<template>
  <div v-if="visible" class="bar__fons" @click.self="tancar">
    <section class="bar" role="dialog" aria-modal="true" aria-labelledby="bar-titol">
      <h2 id="bar-titol">Barra del bar</h2>
      <p>Què et poso? Es paga amb fitxes i és només per fer-la petar: no et dona cap avantatge al joc.</p>
      <p class="bar__saldo">Saldo: {{ sesion.saldo.toLocaleString('ca') }} fitxes</p>

      <ul class="bar__carta">
        <li v-for="beguda in CARTA" :key="beguda.id">
          <button
            type="button"
            class="bar__beguda"
            :disabled="esperant || sesion.saldo < beguda.preu"
            @click="demanar(beguda)"
          >
            <span class="bar__icona" aria-hidden="true">{{ beguda.icona }}</span>
            <span class="bar__nom">{{ beguda.nom }}</span>
            <span class="bar__preu">{{ beguda.preu }} fitxes</span>
          </button>
        </li>
      </ul>

      <p v-if="servida" class="bar__missatge" role="status" aria-live="polite">
        {{ servida.icona }} Salut! Aquí tens {{ servida.text }}.
      </p>
      <p v-if="error" class="bar__error" role="alert">{{ error }}</p>

      <div class="bar__accions">
        <BaseButton variant="secondary" :disabled="esperant" @click="tancar">Tancar</BaseButton>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Mateix aspecte que la caixa (PanelCaja) */
.bar__fons {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: var(--space-4);
  background: rgba(0, 0, 0, 0.78);
  backdrop-filter: blur(3px);
}

.bar {
  width: min(460px, 100%);
  padding: var(--space-6);
  color: var(--color-text);
  background: var(--gradient-wine);
  border: 2px solid var(--color-gold);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-gold);
}

.bar h2 {
  margin: 0 0 var(--space-3);
  color: var(--color-gold-light);
  font-family: var(--font-pixel);
  font-size: var(--font-size-md);
}

.bar p {
  line-height: 1.5;
}

.bar__saldo {
  color: var(--color-gold-light);
  font-weight: 700;
}

/* La carta: dues columnes de begudes */
.bar__carta {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-3);
  margin: var(--space-4) 0;
  padding: 0;
  list-style: none;
}

.bar__beguda {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
  width: 100%;
  padding: var(--space-3);
  color: var(--color-text);
  background: var(--color-surface);
  border: 1px solid var(--color-border-gold);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition:
    transform 120ms ease-out,
    box-shadow 120ms ease-out,
    border-color 120ms ease-out;
}

.bar__beguda:hover:not(:disabled),
.bar__beguda:focus-visible {
  border-color: var(--color-gold);
  box-shadow: var(--shadow-gold);
  transform: translateY(-2px);
}

.bar__beguda:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.bar__icona {
  font-size: 2rem;
  line-height: 1;
}

.bar__nom {
  font-weight: 700;
}

/* El preu, en una fitxa daurada com l'ocupació dels rètols */
.bar__preu {
  padding: 0 var(--space-2);
  color: var(--color-text-on-gold);
  background: var(--color-gold);
  border-radius: 999px;
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.bar__missatge {
  color: var(--color-gold-light);
  font-weight: 700;
}

.bar__error {
  color: var(--color-red-light);
}

.bar__accions {
  display: flex;
  justify-content: flex-end;
  margin-top: var(--space-4);
}
</style>
