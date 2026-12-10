<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import SelectorFoto from '@/components/entrada/SelectorFoto.vue'
import { useSesionStore } from '@/stores/sesion'
import { obtenerEstadistiques } from '@/services/estadistiques'

// Perfil (JAN-12): foto (se sube con JOR-06), nombre, fichas y estadísticas básicas.
const router = useRouter()
const sesion = useSesionStore()

const estadistiques = ref(null)
const error = ref('')

onMounted(async () => {
  try {
    estadistiques.value = await obtenerEstadistiques(sesion.token)
  } catch (e) {
    error.value = e.message
  }
})

// Vuelve a donde tenga sentido: al lobby si estás dentro, si no a la entrada.
function tornar() {
  router.push({ name: sesion.haEntrado ? 'lobby' : 'entrada' })
}
</script>

<template>
  <div class="view">
    <BaseCard title="El meu perfil">
      <div class="perfil">
        <!-- Componente de Jordi (JOR-06): enseña la foto y deja cambiarla -->
        <SelectorFoto />

        <div class="perfil__dades">
          <p class="perfil__nom">{{ sesion.nombre }}</p>
          <p class="perfil__saldo">
            <span aria-hidden="true">🪙</span> {{ sesion.saldo.toLocaleString('ca') }} fitxes
          </p>
        </div>
      </div>

      <h2 class="subtitol">Estadístiques</h2>
      <p v-if="error" class="avis" role="alert">{{ error }}</p>
      <p v-else-if="!estadistiques" class="buit">Carregant…</p>
      <dl v-else class="estadistiques">
        <div class="estadistica">
          <dt>Visites al casino</dt>
          <dd>{{ estadistiques.visites }}</dd>
        </div>
        <div class="estadistica">
          <dt>Partides jugades</dt>
          <dd>{{ estadistiques.partides }}</dd>
        </div>
        <div class="estadistica">
          <dt>Premi més gran</dt>
          <dd>
            {{
              estadistiques.premiMaxim === null
                ? '—'
                : `${estadistiques.premiMaxim.toLocaleString('ca')} fitxes`
            }}
          </dd>
        </div>
      </dl>

      <template #footer>
        <RouterLink :to="{ name: 'ranquing' }" class="enllac">🏆 Rànquing</RouterLink>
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

.perfil {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: var(--space-6);
  margin-bottom: var(--space-6);
}

.perfil__dades {
  flex: 1;
  min-width: 160px;
}

.perfil__nom {
  margin: 0 0 var(--space-2);
  color: var(--color-gold);
  font-family: var(--font-pixel);
  font-size: var(--font-size-lg);
  overflow-wrap: anywhere;
}

.perfil__saldo {
  margin: 0;
  font-weight: 700;
}

.subtitol {
  margin: 0 0 var(--space-3);
  font-size: var(--font-size-md);
}

.estadistiques {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: var(--space-3);
  margin: 0;
}

.estadistica {
  padding: var(--space-3);
  background: var(--color-surface-raised);
  border-radius: var(--radius-sm);
  text-align: center;
}

.estadistica dt {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.estadistica dd {
  margin: var(--space-1) 0 0;
  color: var(--color-gold-light);
  font-size: var(--font-size-lg);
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
