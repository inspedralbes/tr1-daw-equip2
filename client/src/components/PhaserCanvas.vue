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
let interval = null;
let temporitzador = null;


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

    interval = setInterval(() => {
        for (let i = 0; i < rodets.value.length; i++) {
            rodets.value[i] = simbols[Math.floor(Math.random() * simbols.length)];
        }
    }, 100);

    temporitzador = setTimeout(() => {
        clearInterval(interval);
        interval = null;
        temporitzador = null;
        girant.value = false;
    }, 2000);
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
  eventBus.on('slot:obrir', obrirMaquina);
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
    eventBus.off('slot:obrir', obrirMaquina);
    eventBus.off('jugador-mogut-local', actualizarPosicion);
    eventBus.off('preparat', enviarZona);
    eventBus.off('preparat', enviarOcupacio);


    //Netegem els temporitzadors de la màquina
    clearInterval(interval);
    clearTimeout(temporitzador);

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
        <button @click="tancarMaquina" :disabled="girant">Tancar</button>    </div>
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