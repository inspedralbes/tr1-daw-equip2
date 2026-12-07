<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import Phaser from 'phaser'
import { CasinoScene } from '../game/CasinoScene'
import { useSesionStore } from '@/stores/sesion';
import { useJugadoresStore } from '@/stores/jugadores';
import { eventBus } from '../services/eventBus.js';
import { actualizarPosicion } from '../services/socket.js';

// Obtenim les dades de la sessió del jugador
const sesion = useSesionStore();

const jugadores = useJugadoresStore();

const gameContainer = ref(null)
let game = null


// Enviem el perfil de jugador a Phaser
function actualitzarPerfil() {
    eventBus.emit('perfil:local', {
        nom: sesion.nombre,
        color: sesion.color
    });
}

function enviarJugadors() {
    const tots = {};

    for (const u of jugadores.enCasino) {
        if (u.id === sesion.id) continue;

        if (!Number.isFinite(u.x) || !Number.isFinite(u.y)) continue;

        tots[u.id] = u;
    }

    eventBus.emit('xarxa:jugadors', tots);
}

// Enviem la zona actual del jugador a Phaser.
function enviarZona() {
    const jugador = jugadores.buscar(sesion.id);
    const zona = jugador?.zona ?? null;

    eventBus.emit('zona:actual', zona);
}

// Enviem l'ocupació de les zones a Phaser.
function enviarOcupacio() {
    eventBus.emit('zones:ocupacio', jugadores.porZona);
}

watch(() => jugadores.enCasino, () => {
    enviarJugadors();
}, { deep: true });

// Detectem l'entrada i la sortida de les zones.
watch(() => jugadores.buscar(sesion.id)?.zona, (novaZona, antigaZona) => {

    if (antigaZona) {
        eventBus.emit('zona:sortida', antigaZona);
    }

    if (novaZona) {
        eventBus.emit('zona:entrada', novaZona);

    }

    enviarZona();
});

watch(() => jugadores.porZona, () => {
    enviarOcupacio();
});

onMounted(() => {

  eventBus.on('preparat', actualitzarPerfil);
  eventBus.on('preparat', enviarJugadors);
  eventBus.on('jugador-mogut-local', actualizarPosicion);
  eventBus.on('preparat', enviarZona);
  eventBus.on('preparat', enviarOcupacio);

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
  eventBus.off('preparat', enviarJugadors);
  eventBus.off('jugador-mogut-local', actualizarPosicion);
  eventBus.off('preparat', enviarZona);
  eventBus.off('preparat', enviarOcupacio);

  if (game) {
    game.destroy(true)
    game = null
  }
})
</script>

<template>
  <div ref="gameContainer"></div>
</template>