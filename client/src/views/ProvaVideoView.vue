<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { io } from 'socket.io-client'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import VideoTile from '@/components/VideoTile.vue'
import { useSalaVideo } from '@/composables/useSalaVideo.js'

// Prova temporal de JOR-01: dues pestanyes amb la mateixa sala s'han de veure.
// Quan hi hagi el servei de Socket.IO de JAN-04, el socket vindrà d'allà.
const socket = io(import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3000')

const nom = ref('')
const sala = ref('taula-1')

const { local, remots, dins, error, unirse, sortir } = useSalaVideo(socket)
// Es registra després del composable perquè primer es faci «sortir» i després es tanqui el socket.
onUnmounted(() => socket.disconnect())

const valid = computed(() => nom.value.trim().length >= 2 && sala.value.trim().length > 0)
const nomesRebent = computed(() => dins.value && !local.value)

function entrar() {
  unirse(sala.value.trim(), nom.value.trim())
}
</script>

<template>
  <div class="prova">
    <BaseCard title="Prova de videotrucada (JOR-01)">
      <form class="prova__form" @submit.prevent="entrar">
        <label>
          Nom
          <input v-model="nom" maxlength="20" placeholder="Jordi" :disabled="dins" />
        </label>
        <label>
          Sala
          <input v-model="sala" maxlength="50" :disabled="dins" />
        </label>
        <BaseButton v-if="!dins" type="submit" :disabled="!valid">Entra a la trucada</BaseButton>
        <BaseButton v-else variant="danger" @click="sortir">Surt</BaseButton>
      </form>

      <p v-if="error" class="prova__error" role="alert">{{ error }}</p>
      <p v-if="nomesRebent" class="prova__avis">
        No s'ha pogut obrir la càmera: només rebeus el vídeo dels altres.
      </p>
    </BaseCard>

    <div v-if="dins" class="prova__graella">
      <VideoTile v-if="local" :stream="local" :nom="`${nom} (tu)`" local />
      <VideoTile
        v-for="remot in remots"
        :key="remot.id"
        :stream="remot.stream"
        :nom="remot.nom"
        :estat="remot.estat"
      />
    </div>
  </div>
</template>

<style scoped>
.prova {
  display: grid;
  gap: var(--space-6);
}

.prova__form {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: var(--space-4);
}

.prova__form label {
  display: grid;
  gap: var(--space-1);
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.prova__form input {
  padding: var(--space-2) var(--space-3);
  background: var(--color-surface-raised);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text);
  font: inherit;
}

.prova__error {
  margin: var(--space-4) 0 0;
  color: var(--color-red-light);
}

.prova__avis {
  margin: var(--space-4) 0 0;
  color: var(--color-gold-light);
}

.prova__graella {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--space-4);
}
</style>
