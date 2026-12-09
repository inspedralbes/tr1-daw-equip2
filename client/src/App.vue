<script setup>
import { RouterLink, RouterView } from 'vue-router'
import ZonaAvisos from '@/components/ui/ZonaAvisos.vue'
import AvisoConexion from '@/components/ui/AvisoConexion.vue'
import { useSesionStore } from '@/stores/sesion'

// JAN-13: ya no hace falta la navegación temporal (el flujo real lleva de una vista a otra
// y el router no deja saltárselo). En su lugar, la cabecera dice con qué cuenta estás.
const sesion = useSesionStore()
</script>

<template>
  <div class="app-layout">
    <header class="app-header">
      <RouterLink :to="{ name: 'entrada' }" class="app-logo">CasinoPlaza</RouterLink>
      <p v-if="sesion.autenticado" class="app-usuari">
        <span aria-hidden="true">👤</span> {{ sesion.nombre }}
      </p>
    </header>

    <!-- Si se corta la conexión, se explica aquí (JAN-13) -->
    <AvisoConexion />

    <main class="app-main">
      <RouterView />
    </main>

    <!-- Avisos (JAN-11): fuera de <main> para que se vean en todas las vistas -->
    <ZonaAvisos />
  </div>
</template>

<style scoped>
.app-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.app-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-4) var(--space-6);
  background: var(--color-felt-dark);
  border-bottom: 3px solid var(--color-gold);
}

.app-logo {
  font-family: var(--font-pixel);
  font-size: var(--font-size-md);
  color: var(--color-gold);
  text-decoration: none;
}

.app-usuari {
  margin: 0;
  color: var(--color-text-muted);
  font-weight: 600;
}

.app-main {
  flex: 1;
  width: 100%;
  max-width: 1600px;
  margin: 0 auto;
  padding: var(--space-6) var(--space-4);
}
</style>
