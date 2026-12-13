<script setup>
import { ref, watchEffect, computed } from 'vue'
import { URL_SERVIDOR } from '@/services/config'
import { detectarVeu } from '@/services/detectorVeu'

const props = defineProps({
  stream: { type: Object, default: null },
  nom: { type: String, default: '' },
  estat: { type: String, default: '' },
  local: { type: Boolean, default: false },
  foto: { type: String, default: null },
  camaraActiva: { type: Boolean, default: true },
  microActiu: { type: Boolean, default: false },
})

const video = ref(null)
const parlant = ref(false)

// Vue atura el detector quan canvia el flux, se silencia el micro o es desmunta la fitxa.
watchEffect((netejar) => {
  if (!props.microActiu || !props.stream) return
  netejar(detectarVeu(props.stream, (actiu) => {
    parlant.value = actiu
  }))
})

// Comprovar si podem mostrar el vídeo.
const mostrarVideo = computed(() => {
  return props.camaraActiva &&
    props.stream &&
    props.stream.getVideoTracks().length > 0
})

// Construir l'adreça de la foto de perfil.
const fotoUrl = computed(() => {
  if (!props.foto) return null

  return `${URL_SERVIDOR}${props.foto}`
})

watchEffect(() => {
  if (!video.value) return
  video.value.muted = props.local
  video.value.srcObject = props.stream
})
</script>

<template>
  <figure class="tile" :class="{ 'tile--parlant': parlant }">
    <video
      ref="video"
      class="tile__video"
      autoplay
      playsinline
    />

    <div v-if="!mostrarVideo" class="tile__buit">
      <img
        v-if="fotoUrl"
        :src="fotoUrl"
        :alt="'Foto de ' + nom"
        class="tile__foto"
      />

      <span v-else>Sense vídeo</span>
    </div>

    <figcaption class="tile__peu">
      <span>{{ nom }}<span v-if="parlant" class="sr-only"> està parlant</span></span>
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

.tile--parlant {
  border-color: #4ade80;
  outline: 3px solid #4ade80;
  outline-offset: -3px;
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
  background: var(--color-surface-raised);
}

.tile__foto {
  width: 100%;
  height: 100%;
  object-fit: cover;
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
