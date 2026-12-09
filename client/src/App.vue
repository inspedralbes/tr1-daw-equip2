<script setup>
import { RouterLink, RouterView } from 'vue-router'
import ZonaAvisos from '@/components/ui/ZonaAvisos.vue'

// Navegació temporal per moure's entre vistes mentre no hi ha el flux real (JAN-02 / JAN-03).
const links = [
  { to: { name: 'entrada' }, label: 'Entrada' },
  { to: { name: 'lobby' }, label: 'Lobby' },
  { to: { name: 'casino' }, label: 'Casino' },
  { to: { name: 'resum' }, label: 'Resum' },
]
</script>

<template>
  <div class="app-layout">
    <header class="app-header">
      <RouterLink :to="{ name: 'entrada' }" class="app-logo">
        <span class="app-logo__pal" aria-hidden="true">♠</span>
        <span class="app-logo__text">CasinoPlaza</span>
        <span class="app-logo__pal app-logo__pal--vermell" aria-hidden="true">♦</span>
      </RouterLink>
      <nav class="app-nav" aria-label="Navegació principal">
        <RouterLink v-for="link in links" :key="link.label" :to="link.to" class="app-nav__link">
          {{ link.label }}
        </RouterLink>
      </nav>
    </header>
    <!-- Bombetes de rètol de casino que s'encenen en cadena (només decoració) -->
    <div class="app-llums" aria-hidden="true"></div>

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

.app-nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.app-nav__link {
  padding: var(--space-2) var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-pill);
  color: var(--color-text);
  text-decoration: none;
  font-weight: 600;
  transition:
    background var(--transition-fast),
    border-color var(--transition-fast),
    color var(--transition-fast);
}

.app-nav__link:hover {
  border-color: var(--color-border-gold);
  color: var(--color-gold-light);
  background: rgba(0, 0, 0, 0.18);
}

.app-nav__link.router-link-exact-active {
  color: var(--color-text-on-gold);
  background: var(--gradient-gold);
  border-color: var(--color-gold-dark);
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.45), 0 0 14px rgba(246, 220, 139, 0.35);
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
  max-width: 1280px;
  margin: 0 auto;
  padding: var(--space-8) var(--space-4);
}
</style>
