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
    const recuperado = await sesion.entrar({ avatar: avatar.value, color: color.value })
    router.push({ name: recuperado ? 'casino' : 'lobby' })
  } catch {
    // El mensaje ya está en sesion.error y se muestra en el formulario.
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="view">
    <!-- Portada: el nom en or i els quatre pals de la baralla -->
    <header class="portada">
      <p class="portada__pals" aria-hidden="true">
        <span>♠</span><span class="vermell">♥</span><span class="vermell">♦</span><span>♣</span>
      </p>
      <h1 class="portada__titol">CasinoPlaza</h1>
      <p class="portada__lema">Seu a la taula. Juga, xateja i parla cara a cara amb els altres jugadors.</p>
    </header>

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

.portada {
  margin-bottom: var(--space-8);
  text-align: center;
}

.portada__pals {
  display: flex;
  justify-content: center;
  gap: var(--space-4);
  margin: 0 0 var(--space-3);
  font-size: 1.6rem;
  color: var(--color-gold-light);
  text-shadow: 0 0 12px rgba(246, 220, 139, 0.5);
}

.portada__pals .vermell {
  color: #ff8a8a;
  text-shadow: 0 0 12px rgba(255, 120, 120, 0.55);
}

/* El nom en gran, en or metàl·lic (el degradat es veu a través de les lletres) */
.portada__titol {
  margin: 0 0 var(--space-3);
  font-size: clamp(1.4rem, 5vw, var(--font-size-2xl));
  background: var(--gradient-gold);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  text-shadow: none;
  filter: drop-shadow(0 3px 0 rgba(0, 0, 0, 0.6)) drop-shadow(0 0 18px rgba(246, 220, 139, 0.35));
}

.portada__lema {
  margin: 0;
  color: var(--color-text-muted);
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
