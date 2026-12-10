<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { useSesionStore } from '@/stores/sesion'
import { useVisitaStore } from '@/stores/visita'
import { obtenerResum } from '@/services/resum'

// Vista de salida (JAN-10): cuánto tiempo has estado, con quién y cómo te ha ido.
const router = useRouter()
const sesion = useSesionStore()
const visita = useVisitaStore()

const cargando = ref(true)
const resum = ref(null)

onMounted(async () => {
  resum.value = await obtenerResum(sesion.token)
  cargando.value = false
})

// 0 → «menys d'un minut», 45 → «45 min», 75 → «1 h 15 min»
const tiempo = computed(() => {
  const min = resum.value?.minutos ?? 0
  if (min < 1) return "Menys d'un minut"
  if (min < 60) return `${min} min`
  const resto = min % 60
  return resto ? `${Math.floor(min / 60)} h ${resto} min` : `${min / 60} h`
})

const totalPartidas = computed(() => {
  const p = resum.value?.partidas ?? {}
  return (p.ruleta ?? 0) + (p.escurabutxaques ?? 0)
})

// +120 → «+120», -50 → «-50», 0 → «0»
const balanceTexto = computed(() => {
  const b = resum.value?.balance ?? 0
  return `${b > 0 ? '+' : ''}${b.toLocaleString('ca')}`
})

// «Torna a entrar»: si sigues conectado, al lobby; si no, a la entrada.
function tornarAEntrar() {
  router.push({ name: sesion.haEntrado ? 'lobby' : 'entrada' })
}

function tancarSessio() {
  visita.olvidar()
  sesion.cerrarSesion()
  router.push({ name: 'entrada' })
}
</script>

<template>
  <div class="view">
    <BaseCard title="Resum de la visita">
      <p v-if="cargando" class="buit">Carregant el resum…</p>

      <p v-else-if="!resum" class="buit">
        Encara no has fet cap visita al casino. Entra-hi i, quan surtis, aquí veuràs el resum.
      </p>

      <template v-else>
        <!-- <dl>: lista de «nombre → valor», justo lo que es un resumen -->
        <dl class="dades">
          <div class="dada">
            <dt><span aria-hidden="true">⏱️</span> Temps al casino</dt>
            <dd>{{ tiempo }}</dd>
          </div>
          <div class="dada">
            <dt><span aria-hidden="true">🎲</span> Partides jugades</dt>
            <dd>
              {{ totalPartidas }}
              <span v-if="totalPartidas" class="detall">
                (ruleta {{ resum.partidas.ruleta ?? 0 }}, escurabutxaques
                {{ resum.partidas.escurabutxaques ?? 0 }})
              </span>
            </dd>
          </div>
          <div class="dada">
            <dt><span aria-hidden="true">🪙</span> Balanç de fitxes</dt>
            <dd
              class="balanc"
              :class="{ 'balanc--guany': resum.balance > 0, 'balanc--perdua': resum.balance < 0 }"
            >
              {{ balanceTexto }}
              <span class="detall">(ara en tens {{ sesion.saldo.toLocaleString('ca') }})</span>
            </dd>
          </div>
        </dl>

        <h2 class="subtitol"><span aria-hidden="true">📞</span> Has parlat amb</h2>
        <ul v-if="resum.companeros.length" class="companys">
          <li v-for="nombre in resum.companeros" :key="nombre" class="company">{{ nombre }}</li>
        </ul>
        <p v-else class="buit">No has coincidit amb ningú en una trucada.</p>
      </template>

      <template #footer>
        <BaseButton variant="secondary" @click="tancarSessio">Tanca la sessió</BaseButton>
        <BaseButton @click="tornarAEntrar">Torna a entrar</BaseButton>
      </template>
    </BaseCard>
  </div>
</template>

<style scoped>
.view {
  max-width: 520px;
  margin: 0 auto;
}

.dades {
  display: grid;
  gap: var(--space-3);
  margin: 0 0 var(--space-6);
}

.dada {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-3);
  background: var(--color-surface-raised);
  border-radius: var(--radius-sm);
}

.dada dt {
  color: var(--color-text-muted);
}

.dada dd {
  margin: 0;
  font-weight: 700;
}

.detall {
  color: var(--color-text-muted);
  font-family: var(--font-body);
  font-size: var(--font-size-sm);
  font-weight: 400;
}

.balanc {
  font-family: var(--font-pixel);
}

.balanc--guany {
  color: #4ade80;
}

.balanc--perdua {
  color: var(--color-red-light);
}

.subtitol {
  margin: 0 0 var(--space-3);
  font-size: var(--font-size-md);
}

.companys {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.company {
  padding: var(--space-1) var(--space-3);
  border: 1px solid var(--color-gold);
  border-radius: 999px;
  color: var(--color-gold-light);
}

.buit {
  color: var(--color-text-muted);
}
</style>
