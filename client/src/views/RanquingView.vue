<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { useSesionStore } from '@/stores/sesion'
import { URL_SERVIDOR } from '@/services/config'
import { obtenerRanquing } from '@/services/estadistiques'

// Ránking (JAN-12): los 10 jugadores con más fichas.
const router = useRouter()
const sesion = useSesionStore()

const ranquing = ref([])
const cargando = ref(true)
const error = ref('')

async function cargar() {
  cargando.value = true
  error.value = ''
  try {
    ranquing.value = await obtenerRanquing()
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}
onMounted(cargar)

const MEDALLAS = { 1: '🥇', 2: '🥈', 3: '🥉' }

function fotoUrl(foto) {
  return foto ? `${URL_SERVIDOR}${foto}` : null
}

function tornar() {
  router.push({ name: sesion.haEntrado ? 'lobby' : 'entrada' })
}
</script>

<template>
  <div class="view">
    <BaseCard title="Rànquing">
      <p class="intro">Els {{ ranquing.length || 10 }} jugadors amb més fitxes.</p>

      <p v-if="cargando" class="buit">Carregant…</p>
      <div v-else-if="error" class="avis" role="alert">
        <p>{{ error }}</p>
        <BaseButton variant="secondary" @click="cargar">Torna-ho a provar</BaseButton>
      </div>

      <!-- <ol>: la posición ya la da la lista; el número visible es para la vista -->
      <ol v-else class="ranquing">
        <li
          v-for="fila in ranquing"
          :key="fila.nom"
          class="fila"
          :class="{ 'fila--jo': fila.nom === sesion.nombre }"
          :aria-current="fila.nom === sesion.nombre ? 'true' : undefined"
        >
          <span class="fila__posicio">{{ MEDALLAS[fila.posicio] ?? fila.posicio }}</span>
          <img v-if="fotoUrl(fila.foto)" :src="fotoUrl(fila.foto)" alt="" class="fila__foto" />
          <span v-else class="fila__foto fila__foto--inicial" aria-hidden="true">
            {{ fila.nom[0].toUpperCase() }}
          </span>
          <span class="fila__nom">
            {{ fila.nom }}
            <span v-if="fila.nom === sesion.nombre" class="fila__tu">(tu)</span>
          </span>
          <span class="fila__saldo">{{ fila.saldo.toLocaleString('ca') }} 🪙</span>
        </li>
      </ol>

      <template #footer>
        <RouterLink v-if="sesion.autenticado" :to="{ name: 'perfil' }" class="enllac">
          👤 El meu perfil
        </RouterLink>
        <BaseButton variant="secondary" @click="tornar">Tornar</BaseButton>
      </template>
    </BaseCard>
  </div>
</template>

<style scoped>
.view {
  max-width: 560px;
  margin: 0 auto;
}

.intro {
  margin: 0 0 var(--space-4);
  color: var(--color-text-muted);
}

.ranquing {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.fila {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-3);
  background: var(--color-surface-raised);
  border: 2px solid transparent;
  border-radius: var(--radius-sm);
}

.fila--jo {
  border-color: var(--color-gold);
}

.fila__posicio {
  width: 2rem;
  font-family: var(--font-pixel);
  font-size: var(--font-size-sm);
  text-align: center;
}

.fila__foto {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 50%;
  object-fit: cover;
}

.fila__foto--inicial {
  display: grid;
  place-items: center;
  background: var(--color-felt);
  color: var(--color-gold-light);
  font-weight: 700;
}

.fila__nom {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.fila__tu {
  color: var(--color-gold-light);
  font-weight: 400;
}

.fila__saldo {
  color: var(--color-gold);
  font-weight: 700;
}

.enllac {
  align-self: center;
  margin-right: auto;
  font-weight: 600;
}

.avis {
  color: var(--color-red-light);
}

.buit {
  color: var(--color-text-muted);
}
</style>
