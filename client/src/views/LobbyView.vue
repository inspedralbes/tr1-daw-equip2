<script setup>
import { useRouter } from 'vue-router'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { useSesionStore } from '@/stores/sesion'

const router = useRouter()
const sesion = useSesionStore()

// Salir de verdad: desconecta del servidor y vuelve a la Entrada (JAN-02).
function sortir() {
  sesion.salir()
  router.push({ name: 'entrada' })
}

// TODO (JAN-03): llista de jugadors connectats en temps real i comptador des de l'store de jugadors.
</script>

<template>
  <div class="view">
    <BaseCard title="Lobby">
      <p>Aquí es veurà qui està connectat i quanta gent hi ha dins del casino.</p>
      <template #footer>
        <BaseButton variant="secondary" @click="sortir">Sortir</BaseButton>
        <BaseButton @click="router.push({ name: 'casino' })">Entra al casino</BaseButton>
      </template>
    </BaseCard>
  </div>
</template>

<style scoped>
.view {
  max-width: 640px;
  margin: 0 auto;
}
</style>
