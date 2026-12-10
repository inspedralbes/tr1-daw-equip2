<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useConexionStore } from '@/stores/conexion'
import { useSesionStore } from '@/stores/sesion'
import BaseButton from '@/components/ui/BaseButton.vue'

// Franja bajo la cabecera que explica qué pasa con la conexión (JAN-13).
// Va en App.vue: se ve en cualquier vista.
const conexion = useConexionStore()
const sesion = useSesionStore()
const router = useRouter()

const MENSAJES = {
  reconectando: {
    icono: '🔌',
    texto: "S'ha perdut la connexió amb el servidor. Reconnectant…",
  },
  recuperando: {
    icono: '🔄',
    texto: 'Connexió recuperada. Estem restaurant la teva partida…',
  },
  caida: {
    icono: '⛔',
    texto: 'El servidor no respon. Ho continuem intentant, però potser trigarà.',
  },
  recuperada: {
    icono: '🔄',
    texto: 'El període de reconexió ha expirat. Torna a entrar al casino.',
  },
}

const mensaje = computed(() => MENSAJES[conexion.estado] ?? null)

// Con 'caida' y 'recuperada' el jugador necesita una salida: volver a la entrada.
const conBoton = computed(() => ['caida', 'recuperada'].includes(conexion.estado))

function volverAEntrar() {
  sesion.salir() // desconecta del todo: la conexión pasa a 'inactiva' y la franja se va
  router.push({ name: 'entrada' })
}
</script>

<template>
  <!-- role="alert": el lector de pantalla lo anuncia en cuanto aparece -->
  <div
    v-if="mensaje"
    class="aviso-conexion"
    :class="`aviso-conexion--${conexion.estado}`"
    role="alert"
  >
    <span class="aviso-conexion__icono" aria-hidden="true">{{ mensaje.icono }}</span>
    <p class="aviso-conexion__texto">
      {{ mensaje.texto }}
      <span
        v-if="conexion.estado === 'reconectando' && conexion.intentos"
        class="aviso-conexion__intentos"
      >
        (intent {{ conexion.intentos }})
      </span>
    </p>
    <BaseButton v-if="conBoton" variant="secondary" @click="volverAEntrar">
      Torna a l'entrada
    </BaseButton>
  </div>
</template>

<style scoped>
.aviso-conexion {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-4);
  background: var(--color-surface-raised);
  border-bottom: 2px solid var(--color-gold);
  text-align: center;
}

.aviso-conexion--caida {
  border-bottom-color: var(--color-red);
}

.aviso-conexion__icono {
  font-size: 1.25rem;
}

.aviso-conexion__texto {
  margin: 0;
}

.aviso-conexion__intentos {
  color: var(--color-text-muted);
}
</style>
