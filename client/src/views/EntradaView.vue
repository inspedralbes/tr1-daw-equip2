<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSesionStore } from '@/stores/sesion'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import AvatarSelector from '@/components/entrada/AvatarSelector.vue'
import ColorSelector from '@/components/entrada/ColorSelector.vue'
import PrevisualizacionCamara from '@/components/entrada/PrevisualizacionCamara.vue'
import { COLORES } from '@/data/avatares'

const router = useRouter()
const sesion = useSesionStore()

// ── Datos del formulario ──
const nombre = ref('')
const avatar = ref(null)
const color = ref(COLORES[0].valor) // un color ya marcado: un paso menos para el usuario

// ── Estado del formulario ──
const intentado = ref(false) // los errores solo se enseñan después del primer intento
const enviando = ref(false) // evita doble clic mientras se espera al servidor

// ── Validación (las mismas reglas que el servidor) ──
const errores = computed(() => {
  const e = {}
  const n = nombre.value.trim()
  if (n.length === 0) e.nombre = 'Escriu el teu nom.'
  else if (n.length < 2 || n.length > 20) e.nombre = 'El nom ha de tenir entre 2 i 20 caràcters.'
  if (!avatar.value) e.avatar = 'Tria un avatar.'
  if (!color.value) e.color = 'Tria un color.'
  return e
})
const esValido = computed(() => Object.keys(errores.value).length === 0)

async function entrar() {
  intentado.value = true
  if (!esValido.value || enviando.value) return

  enviando.value = true
  try {
    await sesion.entrar({ nombre: nombre.value.trim(), avatar: avatar.value, color: color.value })
    router.push({ name: 'lobby' })
  } catch {
    // El mensaje ya está en sesion.error y se muestra en el formulario.
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="view">
    <BaseCard title="Benvingut a CasinoPlaza">
      <!-- novalidate: la validación la hacemos nosotros, con nuestros mensajes -->
      <form id="form-entrada" class="form" novalidate @submit.prevent="entrar">
        <div class="camp">
          <label for="nom" class="camp__etiqueta">Nom</label>
          <input
            id="nom"
            v-model="nombre"
            class="camp__input"
            type="text"
            maxlength="20"
            autocomplete="nickname"
            placeholder="Com et diuen?"
            :aria-invalid="intentado && !!errores.nombre"
            aria-describedby="error-nom"
          />
          <p v-if="intentado && errores.nombre" id="error-nom" class="error">
            {{ errores.nombre }}
          </p>
        </div>

        <div class="camp">
          <span class="camp__etiqueta">Avatar</span>
          <AvatarSelector v-model="avatar" :color="color" />
          <p v-if="intentado && errores.avatar" class="error">{{ errores.avatar }}</p>
        </div>

        <div class="camp">
          <span class="camp__etiqueta">Color</span>
          <ColorSelector v-model="color" />
          <p v-if="intentado && errores.color" class="error">{{ errores.color }}</p>
        </div>

        <!-- JAN-05: opcional, no bloquea la entrada -->
        <div class="camp">
          <span class="camp__etiqueta">Càmera i micròfon</span>
          <PrevisualizacionCamara :nombre="nombre.trim()" />
        </div>

        <!-- Error que viene del servidor (nombre repetido, sin conexión...) -->
        <p v-if="sesion.error" class="error error--servidor" role="alert">{{ sesion.error }}</p>
      </form>

      <template #footer>
        <BaseButton type="submit" form="form-entrada" :disabled="enviando">
          {{ enviando ? 'Entrant…' : 'Entra' }}
        </BaseButton>
      </template>
    </BaseCard>
  </div>
</template>

<style scoped>
.view {
  max-width: 520px;
  margin: 0 auto;
}

.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.camp {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.camp__etiqueta {
  font-weight: 600;
}

.camp__input {
  padding: var(--space-3);
  background: var(--color-bg);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text);
  font-family: var(--font-body);
  font-size: var(--font-size-md);
}

.camp__input:focus {
  border-color: var(--color-gold);
  outline: none;
}

.camp__input[aria-invalid='true'] {
  border-color: var(--color-red-light);
}

.error {
  margin: 0;
  color: var(--color-red-light);
  font-size: var(--font-size-sm);
}

.error--servidor {
  padding: var(--space-3);
  border: 1px solid var(--color-red);
  border-radius: var(--radius-sm);
}
</style>
