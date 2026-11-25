<script setup>
import { useRouter } from 'vue-router'
import { useSesionStore } from '@/stores/sesion'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseButton from '@/components/ui/BaseButton.vue'

const router = useRouter()
const sesion = useSesionStore()

// TODO (JAN-02): formulario de nombre (2–20 caracteres), selector de avatar y color.
async function entrar() {
  try {
    await sesion.entrar({ nombre: 'Prueba', avatar: 'avatar-1', color: '#d4a017' })
    router.push({ name: 'lobby' })
  } catch {
    // el mensaje ya está en sesion.error
  }
}
</script>

<template>
  <div class="view">
    <BaseCard title="Benvingut a CasinoPlaza">
      <p>Aquí aniran el nom, l'avatar i el color del jugador.</p>
      <p v-if="sesion.error" class="error">{{ sesion.error }}</p>
      <template #footer>
        <BaseButton @click="entrar">Entra</BaseButton>
      </template>
    </BaseCard>
  </div>
</template>

<style scoped>
.view {
  max-width: 480px;
  margin: 0 auto;
}
.error {
  color: var(--color-red-light);
}
</style>
