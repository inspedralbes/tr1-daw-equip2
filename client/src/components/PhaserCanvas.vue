<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import Phaser from 'phaser'
import { CasinoScene } from '../game/CasinoScene'
import { useSesionStore } from '@/stores/sesion';
import { eventBus } from '../services/eventBus.js';

// Obtenim les dades de la sessió del jugador
const sesion = useSesionStore();

const gameContainer = ref(null)
let game = null


// Enviem el perfil de jugador a Phaser
function actualitzarPerfil() {
    eventBus.emit('perfil:local', {
        nom: sesion.nombre,
        color: sesion.color
    });
}

onMounted(() => {

  eventBus.on('preparat', actualitzarPerfil);
  game = new Phaser.Game({
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    parent: gameContainer.value,
    backgroundColor: '#222222',
    pixelArt: true,
    physics: {
            default: 'arcade',
            arcade: {
                gravity: { y: 0 }
            }
        },
        scene: [CasinoScene]

  })
})

onUnmounted(() => {
  
  // Deixem d'escoltar l'esdeveniment preparat
  eventBus.off('preparat', actualitzarPerfil);
  if (game) {
    game.destroy(true)
    game = null
  }
})
</script>

<template>
  <div ref="gameContainer"></div>
</template>