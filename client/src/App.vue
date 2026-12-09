<script setup>
import { RouterLink, RouterView, useRoute } from 'vue-router'
import ZonaAvisos from '@/components/ui/ZonaAvisos.vue'
import AvisoConexion from '@/components/ui/AvisoConexion.vue'
import { useSesionStore } from '@/stores/sesion'

// JAN-13: ya no hace falta la navegación temporal (el flujo real lleva de una vista a otra
// y el router no deja saltárselo). En su lugar, la cabecera dice con qué cuenta estás.
const sesion = useSesionStore()

// el casino porta meta.pantallaCompleta: sense marges, el joc ocupa la finestra
const route = useRoute()
</script>

<template>
  <div class="app-layout" :class="{ 'app-layout--complet': route.meta.pantallaCompleta }">
    <header class="app-header">
      <RouterLink :to="{ name: 'entrada' }" class="app-logo">
        <span class="app-logo__pal" aria-hidden="true">♠</span>
        <span class="app-logo__text">CasinoPlaza</span>
        <span class="app-logo__pal app-logo__pal--vermell" aria-hidden="true">♦</span>
      </RouterLink>
      <p v-if="sesion.autenticado" class="app-usuari">
        <span aria-hidden="true">👤</span> {{ sesion.nombre }}
      </p>
    </header>
    <!-- Bombetes de rètol de casino que s'encenen en cadena (només decoració) -->
    <div class="app-llums" aria-hidden="true"></div>

    <!-- Si se corta la conexión, se explica aquí (JAN-13) -->
    <AvisoConexion />

    <main class="app-main">
      <RouterView />
    </main>

    <!-- Avisos (JAN-11): fuera de <main> para que se vean en todas las vistas. En el casino van
         en la columna de la izquierda, debajo de Presents: los pone CasinoView -->
    <ZonaAvisos v-if="route.name !== 'casino'" />
  </div>
</template>

<style scoped>
.app-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

/* Capçalera granat, com la moqueta del mapa, amb filets daurats a dalt i a baix */
.app-header {
  position: sticky;
  top: 0;
  z-index: 50;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-6);
  background:
    repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.08) 0 2px, transparent 2px 6px),
    var(--gradient-wine);
  border-bottom: 3px solid var(--color-gold);
  box-shadow:
    inset 0 2px 0 var(--color-gold-dark),
    0 1px 0 var(--color-gold-dark),
    0 10px 28px rgba(0, 0, 0, 0.55);
}

.app-logo {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  text-decoration: none;
}

/* El nom en or metàl·lic: el degradat es veu a través de les lletres */
.app-logo__text {
  font-family: var(--font-pixel);
  font-size: var(--font-size-lg);
  background: var(--gradient-gold);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 2px 0 rgba(0, 0, 0, 0.6)) drop-shadow(0 0 10px rgba(246, 220, 139, 0.35));
}

.app-logo__pal {
  color: var(--color-gold-light);
  font-size: 1.4rem;
  text-shadow: 0 0 10px rgba(246, 220, 139, 0.5);
  transition: transform var(--transition);
}

.app-logo__pal--vermell {
  color: #ff8a8a;
  text-shadow: 0 0 10px rgba(255, 120, 120, 0.55);
}

.app-logo:hover .app-logo__pal {
  transform: rotate(-12deg) scale(1.15);
}

.app-logo:hover .app-logo__pal--vermell {
  transform: rotate(12deg) scale(1.15);
}

/* Amb quin compte estàs (JAN-13), com una insígnia daurada */
.app-usuari {
  margin: 0;
  padding: var(--space-1) var(--space-4);
  border: 1px solid var(--color-border-gold);
  border-radius: var(--radius-pill);
  background: rgba(0, 0, 0, 0.25);
  color: var(--color-gold-light);
  font-weight: 600;
}

/* Fila de bombetes: dos colors que s'alternen, com un rètol de casino */
.app-llums {
  height: 8px;
  background-color: var(--color-wine-dark);
  background-image:
    radial-gradient(circle at 9px 4px, var(--color-gold-light) 0 2px, transparent 3px),
    radial-gradient(circle at 0 4px, rgba(255, 140, 140, 0.9) 0 2px, transparent 3px);
  background-size: 18px 8px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5);
  animation: bombetes 1.6s steps(2) infinite;
}

@keyframes bombetes {
  to {
    background-position: 18px 0, -18px 0;
  }
}

.app-main {
  flex: 1;
  width: 100%;
  max-width: 1600px;
  margin: 0 auto;
  padding: var(--space-6) var(--space-4);
}

/* casino: la pàgina fa just l'alçada de la finestra i el joc omple la resta,
   així no hi ha scroll i el mapa es veu sencer */
.app-layout--complet {
  height: 100vh;
  height: 100dvh; /* al mòbil no compta la barra del navegador */
}

.app-layout--complet .app-main {
  display: flex;
  flex-direction: column;
  min-height: 0;
  max-width: none;
  padding: 0;
}

/* en pantalles estretes el casino va en columna i la pàgina torna a fer scroll */
@media (max-width: 900px) {
  .app-layout--complet {
    height: auto;
  }
}
</style>
