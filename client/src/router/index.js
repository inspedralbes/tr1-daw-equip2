import { createRouter, createWebHistory } from 'vue-router'
import { useSesionStore } from '@/stores/sesion'

// Les vistes es carreguen sota demanda perquè la de Casino (amb Phaser) no pesi a l'entrada.
const routes = [
  {
    path: '/',
    name: 'entrada',
    component: () => import('@/views/EntradaView.vue'),
    meta: { title: 'Entrada' },
  },
  {
    path: '/lobby',
    name: 'lobby',
    component: () => import('@/views/LobbyView.vue'),
    meta: { title: 'Lobby', requiereSesion: true },
  },
  {
    path: '/casino',
    name: 'casino',
    component: () => import('@/views/CasinoView.vue'),
    // pantallaCompleta: el joc ocupa tota la finestra (App.vue treu els marges)
    meta: { title: 'Casino', requiereSesion: true, pantallaCompleta: true },
  },
  // Perfil y ránking (JAN-12). El perfil necesita cuenta; el ránking es público.
  {
    path: '/perfil',
    name: 'perfil',
    component: () => import('@/views/PerfilView.vue'),
    meta: { title: 'El meu perfil', requiereCuenta: true },
  },
  {
    path: '/ranquing',
    name: 'ranquing',
    component: () => import('@/views/RanquingView.vue'),
    meta: { title: 'Rànquing' },
  },
  {
    path: '/resum',
    name: 'resum',
    component: () => import('@/views/ResumView.vue'),
    meta: { title: 'Resum' },
  },
  // Prova temporal de la videotrucada (JOR-01). S'eliminarà quan JOR-03 la substitueixi.
  {
    path: '/prova-video',
    name: 'prova-video',
    component: () => import('@/views/ProvaVideoView.vue'),
    meta: { title: 'Prova de vídeo' },
  },
  // Qualsevol ruta desconeguda torna a l'entrada.
  { path: '/:pathMatch(.*)*', redirect: { name: 'entrada' } },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

// Protección de rutas (JAN-02): sin haber entrado no se puede ir al lobby ni al casino,
// y si ya has entrado, la Entrada te lleva al lobby.
// Es async (JAN-08): la primera vez espera a comprobar si había una sesión guardada.
router.beforeEach(async (to) => {
  const sesion = useSesionStore()
  await sesion.restaurarSesion()
  if (to.meta.requiereSesion && !sesion.haEntrado) return { name: 'entrada' }
  if (to.meta.requiereCuenta && !sesion.autenticado) return { name: 'entrada' }
  if (to.name === 'entrada' && sesion.haEntrado) return { name: 'lobby' }
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · CasinoPlaza` : 'CasinoPlaza'
})

export default router
