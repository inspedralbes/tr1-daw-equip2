<script setup>
import { ref, watchEffect } from 'vue'

const props = defineProps({
  /** MediaStream o null si encara no hi ha vídeo */
  stream: { type: Object, default: null },
  nom: { type: String, default: '' },
  estat: { type: String, default: '' },
  /** El vídeo propi es veu sense so, perquè no soni l'eco */
  local: { type: Boolean, default: false },
})

const video = ref(null)

watchEffect(() => {
  if (!video.value) return
  video.value.muted = props.local
  video.value.srcObject = props.stream
})
</script>

<template>
  <figure class="tile">
    <video ref="video" class="tile__video" autoplay playsinline />
    <p v-if="!stream" class="tile__buit">Sense vídeo</p>
    <figcaption class="tile__peu">
      <span>{{ nom }}</span>
      <span v-if="estat" class="tile__estat">{{ estat }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.tile {
  position: relative;
  margin: 0;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: var(--color-surface-raised);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
}

.tile__video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.tile__buit {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  color: var(--color-text-muted);
}

.tile__peu {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-3);
  background: rgba(0, 0, 0, 0.65);
  font-size: var(--font-size-sm);
}

.tile__estat {
  color: var(--color-gold-light);
}
</style>
