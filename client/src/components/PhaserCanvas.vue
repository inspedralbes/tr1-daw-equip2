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

const maquinaActiva = ref(null);

// Guardem els símbols dels tres rodets
const rodets = ref(['🍒', '🍋', '🔔']);

// Controlem si la màquina està girant
const girant = ref(false);

// Símbols disponibles de la màquina
const simbols = ['🍒', '🍋', '🔔', '⭐', '🍇', '7️⃣'];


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

// Guardem la màquina seleccionada
function obrirMaquina(nom) {
    maquinaActiva.value = nom;
    eventBus.emit('controls:bloquejar', true);

}

// Tanquem la finestra de la màquina
function tancarMaquina() {
    if (girant.value) return;

    maquinaActiva.value = null;
    eventBus.emit('controls:bloquejar', false);
    
}

// Iniciem la tirada de la màquina
function tirar() {
    if (girant.value) return;

    girant.value = true;

    const interval = setInterval(() => {
        for (let i = 0; i < rodets.value.length; i++) {
            rodets.value[i] = simbols[Math.floor(Math.random() * simbols.length)];
        }
    }, 100);

    setTimeout(() => {
        clearInterval(interval);
        girant.value = false;
    }, 2000);
}

watch(() => jugadores.enCasino, () => {
    enviarJugadors();
}, { deep: true });

onMounted(() => {

  eventBus.on('preparat', actualitzarPerfil);
  eventBus.on('preparat', enviarJugadors);
  eventBus.on('slot:obrir', obrirMaquina);
  eventBus.on('jugador-mogut-local', actualizarPosicion);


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
  eventBus.off('slot:obrir', obrirMaquina);
  eventBus.off('jugador-mogut-local', actualizarPosicion);

  if (game) {
    game.destroy(true)
    game = null
  }
})
</script>

<template>
  <div ref="gameContainer"></div>

  <div v-if="maquinaActiva" class="modal-overlay">
    <div class="modal-contingut">
        <h3>Escurabutxaques - {{ maquinaActiva }}</h3>
        
        <div class="rodets">
            <div v-for="(simbol, index) in rodets" :key="index" class="rodet">
                {{ simbol }}
            </div>
        </div> 
    
        <button @click="tirar" :disabled="girant">Tirar</button>
        <button @click="tancarMaquina">Tancar</button>
    </div>
  </div> 
</template>
<style scoped>
.modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
}

.modal-contingut {
    background: #222222;
    color: white;
    padding: 24px;
    border-radius: 12px;
}

.rodets {
    display: flex;
    gap: 12px;
    justify-content: center;
    margin: 20px 0;
}

.rodet {
    width: 80px;
    height: 80px;
    background: white;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 40px;
}

</style>