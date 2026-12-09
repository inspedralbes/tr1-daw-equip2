<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSesionStore } from '@/stores/sesion'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import AvatarSelector from '@/components/entrada/AvatarSelector.vue'
import ColorSelector from '@/components/entrada/ColorSelector.vue'
import PrevisualizacionCamara from '@/components/entrada/PrevisualizacionCamara.vue'
import FormularioAcceso from '@/components/entrada/FormularioAcceso.vue'
import { COLORES } from '@/data/avatares'
import SelectorFoto from '@/components/entrada/SelectorFoto.vue'

const router = useRouter()
const sesion = useSesionStore()

// Paso 1 (JAN-08): sin cuenta se ve el login. Paso 2 (JAN-02): avatar, color y cámara.
const titulo = computed(() =>
  sesion.autenticado ? `Hola, ${sesion.nombre}!` : 'Benvingut a CasinoPlaza',
)

// ── Datos del formulario ──
// El nombre ya no se escribe aquí: es el de la cuenta (sesion.nombre).
const avatar = ref(null)
const color = ref(COLORES[0].valor) // un color ya marcado: un paso menos para el usuario

// ── Estado del formulario ──
const intentado = ref(false) // los errores solo se enseñan después del primer intento
const enviando = ref(false) // evita doble clic mientras se espera al servidor

// ── Validación ──
const errores = computed(() => {
  const e = {}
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
    await sesion.entrar({ avatar: avatar.value, color: color.value })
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
    <BaseCard :title="titulo">
      <!-- Paso 1: iniciar sesión o crear la cuenta (JAN-08) -->
      <FormularioAcceso v-if="!sesion.autenticado" />

      <!-- Paso 2: cómo te verán en el casino (JAN-02 y JAN-05) -->
      <!-- novalidate: la validación la hacemos nosotros, con nuestros mensajes -->
      <form v-else id="form-entrada" class="form" novalidate @submit.prevent="entrar">
        <p class="saldo">🪙 Tens {{ sesion.saldo.toLocaleString('ca') }} fitxes</p>
        <!-- JOR-06: foto de perfil opcional -->
        <div class="camp">
         <span class="camp__etiqueta">Foto de perfil</span>
         <SelectorFoto />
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
          <PrevisualizacionCamara :nombre="sesion.nombre" />
        </div>

        <!-- Error que viene del servidor (sin conexión...) -->
        <p v-if="sesion.error" class="error error--servidor" role="alert">{{ sesion.error }}</p>
      </form>

      <template v-if="sesion.autenticado" #footer>
        <button type="button" class="tancar" @click="sesion.cerrarSesion()">
          No ets {{ sesion.nombre }}? Tanca la sessió
        </button>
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

.saldo {
  margin: 0;
  color: var(--color-gold-light);
  font-weight: 700;
}

.tancar {
  margin-right: auto;
  padding: 0;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-family: var(--font-body);
  font-size: var(--font-size-sm);
  text-decoration: underline;
  cursor: pointer;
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
