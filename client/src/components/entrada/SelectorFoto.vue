
<script setup>
import { ref, computed } from 'vue'
import { useSesionStore } from '@/stores/sesion'
import { pujarFoto } from '@/services/perfil'
import { URL_SERVIDOR } from '@/services/config'
import BaseButton from '@/components/ui/BaseButton.vue'

const sesion = useSesionStore()

const fitxer = ref(null)
const pujant = ref(false)
const error = ref('')
const missatge = ref('')
const versio = ref(0)

const fotoUrl = computed(() => {
  if (!sesion.foto) return null

  return `${URL_SERVIDOR}${sesion.foto}?v=${versio.value}`
})

// Comprovar el fitxer seleccionat.
function seleccionarFoto(event) {
  error.value = ''
  missatge.value = ''
  fitxer.value = null

  const seleccionat = event.target.files[0]

  if (!seleccionat) return

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(seleccionat.type)) {
    error.value = 'Selecciona una imatge JPG, PNG o WebP.'
    return
  }

  if (seleccionat.size > 5 * 1024 * 1024) {
    error.value = 'La imatge no pot superar els 5 MB.'
    return
  }

  fitxer.value = seleccionat
}

// Pujar la fotografia al servidor.
async function guardarFoto() {
  if (!fitxer.value || pujant.value) return

  pujant.value = true
  error.value = ''
  missatge.value = ''

  const token = sesion.token

  try {
    const resposta = await pujarFoto(fitxer.value, token)

    if (sesion.token !== token) return

    sesion.actualitzarFoto(resposta.foto)
    versio.value = Date.now()
    missatge.value = 'Foto de perfil actualitzada.'
  } catch (e) {
    error.value = e.message
  } finally {
    pujant.value = false
  }
}
</script>

<template>
  <div class="selector-foto">
    <img
      v-if="fotoUrl"
      :src="fotoUrl"
      alt="Foto de perfil"
      class="foto-perfil"
    />

    <p v-else>Encara no tens foto de perfil.</p>

    <input
      type="file"
      aria-label="Seleccionar foto de perfil"
      accept="image/jpeg,image/png,image/webp"
      :disabled="pujant"
      @change="seleccionarFoto"
    />

    <BaseButton
      type="button"
      :disabled="!fitxer || pujant"
      @click="guardarFoto"
    >
      {{ pujant ? 'Pujant foto...' : 'Guardar foto' }}
    </BaseButton>

    <p v-if="error" class="error-foto" role="alert">
      {{ error }}
    </p>

    <p v-if="missatge" class="missatge-foto" role="status">
      {{ missatge }}
    </p>
  </div>
</template>

<style scoped>
.selector-foto {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
}

.foto-perfil {
  width: 120px;
  height: 120px;
  object-fit: cover;
  border-radius: 50%;
  border: 2px solid var(--color-border);
}

.selector-foto input {
  max-width: 100%;
  color: inherit;
}

.error-foto {
  color: var(--color-red-light);
  margin: 0;
}

.missatge-foto {
  color: #4ade80;
  margin: 0;
}
</style>