<script setup>
import { useRouter } from 'vue-router'
import BaseButton from '@/components/ui/BaseButton.vue'
import PhaserCanvas from '@/components/PhaserCanvas.vue'
import { ref } from 'vue'
import { actualizarEstado } from '@/services/socket'

const router = useRouter()
const errorSalida = ref('')

// Avisa al servidor de que el jugador abandona el casino.
async function sortirCasino() {
  errorSalida.value = ''

  try {
    const respuesta = await actualizarEstado('lobby')

    if (!respuesta.ok) {
      errorSalida.value = respuesta.error
      return
    }

    router.push({ name: 'resum' })
  } catch (error) {
    errorSalida.value = 'No s\'ha pogut contactar amb el servidor.'
    console.error('Error al sortir del casino:', error)
  }
}

// TODO (MIG-02, Jordi): substituir el contenidor pel component del canvas de Phaser.
</script>

<template>
  <div class="casino">
    <div class="casino__toolbar">
      <h1>Casino</h1>
      <BaseButton variant="danger" @click="sortirCasino">Sortir</BaseButton>
    </div>

    <p v-if="errorSalida" role="alert">
        {{ errorSalida }}
    </p>

    <div class="casino__game" aria-label="Espai del casino">
      <PhaserCanvas />
    </div>
  </div>
</template>

<style scoped>
.casino__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
}

.casino__toolbar h1 {
  margin: 0;
}

.casino__game {
  display: grid;
  place-items: center;
  aspect-ratio: 16 / 9;
  background: var(--color-felt);
  border: 4px solid var(--color-gold);
  border-radius: var(--radius-md);
  color: var(--color-text-muted);
}
</style>
