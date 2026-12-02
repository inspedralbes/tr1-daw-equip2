<script setup>
import { computed, watchEffect } from 'vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import VideoTile from '@/components/VideoTile.vue'
import { usePrevisualizacion } from '@/composables/usePrevisualizacion'
import { useLlamadaStore } from '@/stores/llamada'

defineProps({
  // Nombre que se ve debajo del vídeo (el que está escribiendo en el formulario)
  nombre: { type: String, default: '' },
})

const llamada = useLlamadaStore()
// Un composable devuelve refs, así que aquí sí se puede hacer destructuring (con un store, no).
const { stream, estado, error, tieneVideo, tieneAudio, nivelMicro, activar, parar } =
  usePrevisualizacion()

// Las preferencias viven en el store `llamada` (las leerá la videollamada de Jordi).
// enabled = false deja la pista en negro / en silencio sin cerrar el dispositivo.
watchEffect(() => {
  stream.value?.getVideoTracks().forEach((pista) => {
    pista.enabled = llamada.camaraActiva
  })
  stream.value?.getAudioTracks().forEach((pista) => {
    pista.enabled = llamada.microActivo
  })
})

// Con la cámara apagada se pasa null y VideoTile enseña «Sense vídeo».
const streamVisible = computed(() =>
  llamada.camaraActiva && tieneVideo.value ? stream.value : null,
)
const porcentaje = computed(() => Math.round(nivelMicro.value * 100))
</script>

<template>
  <div class="previa">
    <div class="previa__video">
      <VideoTile :stream="streamVisible" :nom="nombre || 'Tu'" local />
    </div>

    <div class="previa__lateral">
      <!-- 1. Todavía no se ha pedido permiso (o ha fallado y se puede reintentar) -->
      <template v-if="estado === 'inactivo' || estado === 'error'">
        <p class="previa__ajuda">
          Comprova que et veuran i et sentiran bé. És opcional: pots entrar sense vídeo.
        </p>
        <BaseButton variant="secondary" @click="activar">🎥 Prova la càmera</BaseButton>
      </template>

      <!-- 2. El navegador está enseñando el diálogo de permiso -->
      <p v-else-if="estado === 'pidiendo'" class="previa__ajuda" aria-live="polite">
        Accepta el permís que et demana el navegador…
      </p>

      <!-- 3. Funcionando: interruptores y nivel del micro -->
      <template v-else>
        <BaseButton
          variant="secondary"
          :aria-pressed="llamada.camaraActiva"
          :disabled="!tieneVideo"
          @click="llamada.alternarCamara()"
        >
          {{ llamada.camaraActiva && tieneVideo ? '🎥 Càmera activada' : '🚫 Càmera apagada' }}
        </BaseButton>
        <BaseButton
          variant="secondary"
          :aria-pressed="llamada.microActivo"
          :disabled="!tieneAudio"
          @click="llamada.alternarMicro()"
        >
          {{ llamada.microActivo && tieneAudio ? '🎙️ Micro activat' : '🔇 Micro silenciat' }}
        </BaseButton>

        <div v-if="tieneAudio" class="nivell">
          <span class="nivell__text">Parla per provar el micro</span>
          <div
            class="nivell__fons"
            role="meter"
            aria-label="Nivell del micròfon"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="porcentaje"
          >
            <div class="nivell__barra" :style="{ width: `${porcentaje}%` }" />
          </div>
        </div>

        <button type="button" class="previa__apagar" @click="parar">Apaga la prova</button>
      </template>

      <p v-if="error" class="previa__error" role="alert">
        {{ error }} Pots entrar igualment sense vídeo.
      </p>
    </div>
  </div>
</template>

<style scoped>
.previa {
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: var(--space-4);
  align-items: start;
}

@media (max-width: 480px) {
  .previa {
    grid-template-columns: 1fr;
  }
}

/* Efecto espejo: uno espera verse como en un espejo, no como le ven los demás.
   :deep() porque el <video> está dentro de VideoTile (otro componente). */
.previa__video :deep(video) {
  transform: scaleX(-1);
}

.previa__lateral {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.previa__ajuda {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.previa__error {
  margin: 0;
  color: var(--color-red-light);
  font-size: var(--font-size-sm);
}

.previa__apagar {
  align-self: flex-start;
  padding: 0;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-family: var(--font-body);
  font-size: var(--font-size-sm);
  text-decoration: underline;
  cursor: pointer;
}

.nivell {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.nivell__text {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.nivell__fons {
  height: 10px;
  overflow: hidden;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

.nivell__barra {
  height: 100%;
  background: var(--color-gold);
}
</style>
