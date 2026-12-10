<script setup>
import { computed, ref, watch } from 'vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { useSesionStore } from '@/stores/sesion'

const sesion = useSesionStore()

// 'login' o 'registre': el mismo formulario sirve para las dos cosas.
const modo = ref('login')
const esRegistro = computed(() => modo.value === 'registre')

const nom = ref('')
const contrasenya = ref('')
const repetir = ref('')
const verContrasenya = ref(false)

const intentado = ref(false)
const enviando = ref(false)
const errorServidor = ref('')

// Las mismas reglas que el servidor (a confirmar con Miguel en MIG-07).
const errores = computed(() => {
  const e = {}
  const n = nom.value.trim()
  if (n.length < 2 || n.length > 20) e.nom = 'El nom ha de tenir entre 2 i 20 caràcters.'
  if (contrasenya.value.length === 0) e.contrasenya = 'Escriu la contrasenya.'
  else if (esRegistro.value && contrasenya.value.length < 8)
    e.contrasenya = 'La contrasenya ha de tenir 8 caràcters o més.'
  if (esRegistro.value && repetir.value !== contrasenya.value)
    e.repetir = 'Les contrasenyes no coincideixen.'
  return e
})
const esValido = computed(() => Object.keys(errores.value).length === 0)

// Al cambiar de modo se empieza de cero (salvo el nombre, que suele ser el mismo).
watch(modo, () => {
  contrasenya.value = ''
  repetir.value = ''
  intentado.value = false
  errorServidor.value = ''
})

async function enviar() {
  intentado.value = true
  errorServidor.value = ''
  if (!esValido.value || enviando.value) return

  enviando.value = true
  const datos = { nom: nom.value.trim(), contrasenya: contrasenya.value }
  try {
    if (esRegistro.value) await sesion.registrarse(datos)
    else await sesion.iniciarSesion(datos)
    // Ya no hace falta: la contraseña no se queda en memoria más de lo necesario.
    contrasenya.value = ''
    repetir.value = ''
  } catch (e) {
    errorServidor.value = e.message
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <form class="acces" novalidate @submit.prevent="enviar">
    <!-- Pestañas: iniciar sesión o registrarse -->
    <div class="acces__modes" role="group" aria-label="Tipus d'accés">
      <button type="button" class="acces__mode" :aria-pressed="!esRegistro" @click="modo = 'login'">
        Inicia sessió
      </button>
      <button
        type="button"
        class="acces__mode"
        :aria-pressed="esRegistro"
        @click="modo = 'registre'"
      >
        Crea un compte
      </button>
    </div>

    <div class="camp">
      <label for="acces-nom" class="camp__etiqueta">Nom d'usuari</label>
      <input
        id="acces-nom"
        v-model="nom"
        class="camp__input"
        type="text"
        maxlength="20"
        autocomplete="username"
        :aria-invalid="intentado && !!errores.nom"
        aria-describedby="acces-error-nom"
      />
      <p v-if="intentado && errores.nom" id="acces-error-nom" class="error">{{ errores.nom }}</p>
    </div>

    <div class="camp">
      <label for="acces-contrasenya" class="camp__etiqueta">Contrasenya</label>
      <div class="contrasenya">
        <!-- autocomplete: el gestor de contraseñas sabe si ha de rellenar o proponer una nueva -->
        <input
          id="acces-contrasenya"
          v-model="contrasenya"
          class="camp__input"
          :type="verContrasenya ? 'text' : 'password'"
          :autocomplete="esRegistro ? 'new-password' : 'current-password'"
          :aria-invalid="intentado && !!errores.contrasenya"
          aria-describedby="acces-error-contrasenya"
        />
        <button
          type="button"
          class="contrasenya__veure"
          :aria-pressed="verContrasenya"
          @click="verContrasenya = !verContrasenya"
        >
          {{ verContrasenya ? 'Amaga' : 'Mostra' }}
        </button>
      </div>
      <p v-if="intentado && errores.contrasenya" id="acces-error-contrasenya" class="error">
        {{ errores.contrasenya }}
      </p>
    </div>

    <div v-if="esRegistro" class="camp">
      <label for="acces-repetir" class="camp__etiqueta">Repeteix la contrasenya</label>
      <input
        id="acces-repetir"
        v-model="repetir"
        class="camp__input"
        :type="verContrasenya ? 'text' : 'password'"
        autocomplete="new-password"
        :aria-invalid="intentado && !!errores.repetir"
        aria-describedby="acces-error-repetir"
      />
      <p v-if="intentado && errores.repetir" id="acces-error-repetir" class="error">
        {{ errores.repetir }}
      </p>
    </div>

    <p v-if="errorServidor" class="error error--servidor" role="alert">{{ errorServidor }}</p>

    <BaseButton type="submit" :disabled="enviando">
      <template v-if="enviando">Un moment…</template>
      <template v-else>{{ esRegistro ? 'Crea el compte' : 'Inicia sessió' }}</template>
    </BaseButton>
  </form>
</template>

<style scoped>
.acces {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.acces__modes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 4px;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid var(--color-border-gold);
  border-radius: var(--radius-pill);
  overflow: hidden;
}

.acces__mode {
  padding: var(--space-2);
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-family: var(--font-body);
  font-size: var(--font-size-md);
  font-weight: 600;
  cursor: pointer;
}

.acces__mode {
  border-radius: var(--radius-pill);
  transition: background var(--transition-fast), color var(--transition-fast);
}

.acces__mode[aria-pressed='true'] {
  background: var(--gradient-gold);
  color: var(--color-text-on-gold);
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.4), 0 0 12px rgba(246, 220, 139, 0.3);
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
  width: 100%;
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

.contrasenya {
  display: flex;
  gap: var(--space-2);
}

.contrasenya__veure {
  flex-shrink: 0;
  padding: 0 var(--space-3);
  background: var(--color-surface-raised);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text);
  font-family: var(--font-body);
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
