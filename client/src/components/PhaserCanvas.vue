<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import Phaser from 'phaser'
import { CasinoScene } from '../game/CasinoScene'
import { useSesionStore } from '@/stores/sesion';
import { useJugadoresStore } from '@/stores/jugadores';
import { useRuletaStore } from '@/stores/ruleta';
import { eventBus } from '../services/eventBus.js';
import { actualizarPosicion, tirarEscurabutxaques  } from '../services/socket.js';

// Obtenim les dades de la sessió del jugador
const sesion = useSesionStore();

const jugadores = useJugadoresStore();
const ruleta = useRuletaStore();

const gameContainer = ref(null)
let game = null

const soSilenciat = ref(false);

function silenciarSo() {
    if (!game) return;

    soSilenciat.value = !soSilenciat.value;
    game.sound.mute = soSilenciat.value;
}

const maquinaActiva = ref(null);

// Guardem els símbols dels tres rodets
const rodets = ref(['🍒', '🍋', '🔔']);

// Controlem si la màquina està girant
const girant = ref(false);

// Símbols disponibles de la màquina
const simbols = ['🍒', '🍋', '🔔', '⭐', '🍇', '7️⃣'];
let interval = null;

// Guardem l'aposta del jugador
const aposta = ref(10);

// Guardem el premi retornat pel servidor
const premi = ref(null);

// Guardem els errors de la tirada
const errorTirada = ref('');

// Enviem el perfil de jugador a Phaser
function actualitzarPerfil() {
    eventBus.emit('perfil:local', {
        nom: sesion.nombre,
        color: sesion.color,
        avatar: sesion.avatar // quin personatge porta (game/personatges.js)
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
    premi.value = null;
    errorTirada.value = ''
    eventBus.emit('controls:bloquejar', true);

}

// Tanquem la finestra de la màquina
function tancarMaquina() {
    if (girant.value) return;

    maquinaActiva.value = null;
    eventBus.emit('controls:bloquejar', false);

}

// Iniciem la tirada de la màquina
async function tirar() {
    if (girant.value) return;

    girant.value = true;
    premi.value = null;
    errorTirada.value = '';
    game.sound.play('tragaperras', { volume: 0.5 });
    interval = setInterval(() => {
        for (let i = 0; i < rodets.value.length; i++) {
            rodets.value[i] = simbols[Math.floor(Math.random() * simbols.length)];
        }
    }, 100);

    try {
        const [resposta] = await Promise.all([
            tirarEscurabutxaques(maquinaActiva.value, aposta.value),
            new Promise((resolve) => {
                setTimeout(resolve, 2000);
            })
        ]);
        if (!resposta.ok) {
            errorTirada.value = resposta.error;
            return;
        }

        // Mostrem el resultat decidit pel servidor
        rodets.value = resposta.rodets;
        premi.value = resposta.premi;

        // Aturem el so de la tirada
        game?.sound.stopByKey('tragaperras');

        // Reproduïm el so segons el resultat
        if (premi.value > aposta.value) {
            game?.sound.play('premi', { volume: 0.5 });
        } else if (premi.value === aposta.value) {
            game?.sound.play('empat', { volume: 0.5 });
        } else {
            game?.sound.play('perdua', { volume: 0.5 });
        }
                // Avís de premi gran (JAN-11): useAvisosCasino decideix si és prou gran.
        eventBus.emit('premi:gran', { nombre: sesion.nombre, fichas: resposta.premi });

        // Actualitzem el saldo del jugador
        sesion.actualitzarSaldo(resposta.saldo);

    } catch {
        errorTirada.value = 'No s’ha pogut confirmar la tirada. Comprova el saldo.';

    } finally {
        game?.sound.stopByKey('tragaperras');
        clearInterval(interval);

        interval = null;
        girant.value = false;
    }
}
// Enviem la zona actual del jugador a Phaser.
// Posem el jugador on diu el servidor. Normalment és el punt d'aparició del mapa,
// però si la recepció és plena el servidor el fa aparèixer al passadís.
function enviarPosicioInicial() {
    const jugador = jugadores.buscar(sesion.id);

    if (jugador && Number.isFinite(jugador.x) && Number.isFinite(jugador.y)) {
        eventBus.emit('jugador:corregir-posicio', { x: jugador.x, y: jugador.y });
    }
}

function enviarZona() {
    const jugador = jugadores.buscar(sesion.id);
    const zona = jugador?.zona ?? null;

    eventBus.emit('zona:actual', zona);
}

// Enviem l'ocupació de les zones a Phaser.
function enviarOcupacio() {
    eventBus.emit('zones:ocupacio', jugadores.porZona);
}

// Enviem l'estat de la videotrucada local a Phaser.
function enviarEstatTrucada() {
    const jugador = jugadores.buscar(sesion.id);

    eventBus.emit('trucada:local', {
        enLlamada: jugador?.enLlamada ?? false,
        microActivo: jugador?.microActivo ?? false,
        camaraActiva: jugador?.camaraActiva ?? false
    });
}

// Enviem l'estat actual de la ruleta a Phaser.
function enviarEstatRuleta() {
    eventBus.emit('ruleta:estat', ruleta.estado);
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

// Reproduïm els sons d'inici i fi de trucada.
watch(() => jugadores.buscar(sesion.id)?.enLlamada, (nova, antiga) => {
    if (nova === true && antiga === false) {
        eventBus.emit('so:reproduir', 'trucada-inici');
    }

    if (nova === false && antiga === true) {
        eventBus.emit('so:reproduir', 'trucada-fi');
    }
});

// Detectem els canvis de la videotrucada local.
watch(
   () => {
        const jugador = jugadores.buscar(sesion.id);

        return [
            jugador?.enLlamada,
            jugador?.microActivo,
            jugador?.camaraActiva
        ];
    },
    () => {
        enviarEstatTrucada();
    }
);

onMounted(() => {

  eventBus.on('preparat', actualitzarPerfil);
  eventBus.on('preparat', enviarJugadors);
  eventBus.on('preparat', enviarPosicioInicial);
  eventBus.on('slot:obrir', obrirMaquina);
  eventBus.on('jugador-mogut-local', actualizarPosicion);
  eventBus.on('preparat', enviarZona);
  eventBus.on('preparat', enviarOcupacio);
  eventBus.on('preparat', enviarEstatTrucada);
  eventBus.on('preparat', enviarEstatRuleta);
  game = new Phaser.Game({
    type: Phaser.AUTO,
    audio: {
        disableWebAudio: true
    },
    width: 800,
    height: 600,
    parent: gameContainer.value,
    // pantalla gran: el canvas fa la mida del contenidor i es refà si canvia
    // (finestra, pantalla completa...). el zoom el calcula CasinoScene.
    scale: { mode: Phaser.Scale.RESIZE },
    backgroundColor: '#05110b', // el fons del tema: si la càmera arriba a la vora del mapa, no es veu una franja grisa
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
    eventBus.off('preparat', enviarPosicioInicial);
    eventBus.off('slot:obrir', obrirMaquina);
    eventBus.off('jugador-mogut-local', actualizarPosicion);
    eventBus.off('preparat', enviarZona);
    eventBus.off('preparat', enviarOcupacio);
    eventBus.off('preparat', enviarEstatTrucada);
    eventBus.off('preparat', enviarEstatRuleta);


    //Netegem els temporitzadors de la màquina
    clearInterval(interval);

    if (game) {
        game.destroy(true)
        game = null
    }
})
</script>

<template>
  <div ref="gameContainer" class="joc"></div>
  <button class="boto-so" @click="silenciarSo">
    {{ soSilenciat ? ' Activar so' : ' Silenciar so' }}
</button>

  <div v-if="maquinaActiva" class="modal-overlay">
    <div class="maquina" role="dialog" aria-modal="true" aria-labelledby="maquina-titol">
        <!-- Rètol de dalt, amb bombetes que s'encenen en cadena -->
        <div class="maquina__retol">
            <h3 id="maquina-titol" class="maquina__titol">Escurabutxaques</h3>
            <span class="maquina__nom">{{ maquinaActiva }}</span>
        </div>

        <div class="maquina__marcador">
            <span class="maquina__marcador-text">Saldo</span>
            <strong class="maquina__saldo">{{ sesion.saldo.toLocaleString('ca') }}</strong>
            <span class="maquina__marcador-text">fitxes</span>
        </div>

        <!-- Els tres rodets. Les fletxes dels costats marquen la línia de premi;
             la línia només s'encén quan guanyes -->
        <div class="maquina__finestra" :class="{ 'maquina__finestra--guanya': !girant && premi !== null && premi > aposta }">
            <div v-for="(simbol, index) in rodets" :key="index" class="rodet" :class="{ 'rodet--girant': girant }">
                <span class="rodet__simbol">{{ simbol }}</span>
            </div>
            <span class="maquina__linia" aria-hidden="true"></span>
        </div>

        <p
            class="maquina__resultat"
            :class="{ 'maquina__resultat--guanya': !girant && premi !== null && premi > aposta }"
            aria-live="polite"
        >
            <template v-if="girant">Girant…</template>
            <template v-else-if="premi === null">Tria l'aposta i tira!</template>
            <template v-else-if="premi > aposta">Premi! +{{ premi.toLocaleString('ca') }} fitxes</template>
            <template v-else-if="premi > 0">Recuperes l'aposta</template>
            <template v-else>Sense premi. Torna-ho a provar!</template>
        </p>

        <p v-if="errorTirada" class="error-tirada" role="alert">
            {{ errorTirada }}
        </p>

        <!-- L'aposta: fitxes ràpides o el número exacte (d'1 a 100) -->
        <div class="maquina__aposta">
            <label for="aposta" class="maquina__etiqueta">Aposta</label>
            <div class="maquina__fitxes" role="group" aria-label="Aposta ràpida">
                <button
                    v-for="valor in [5, 10, 25, 50, 100]"
                    :key="valor"
                    type="button"
                    class="fitxa-aposta"
                    :class="{ 'fitxa-aposta--triada': aposta === valor }"
                    :disabled="girant"
                    :aria-pressed="aposta === valor"
                    @click="aposta = valor"
                >{{ valor }}</button>
            </div>
            <input
                id="aposta"
                v-model.number="aposta"
                class="maquina__input"
                type="number"
                min="1"
                max="100"
                step="1"
                :disabled="girant"
            />
        </div>

        <div class="maquina__accions">
            <button class="maquina__tirar" @click="tirar" :disabled="girant || !Number.isInteger(aposta) || aposta < 1 || aposta > 100">Tirar</button>
            <button class="maquina__tancar" @click="tancarMaquina" :disabled="girant">Tancar</button>
        </div>

        <details class="maquina__premis">
            <summary>Taula de premis</summary>
            <ul>
                <li><span>7️⃣ 7️⃣ 7️⃣</span><span>× 50</span></li>
                <li><span>⭐ ⭐ ⭐</span><span>× 20</span></li>
                <li><span>🔔 🔔 🔔</span><span>× 15</span></li>
                <li><span>🍇 🍇 🍇</span><span>× 10</span></li>
                <li><span>🍋 🍋 🍋</span><span>× 8</span></li>
                <li><span>🍒 🍒 🍒</span><span>× 5</span></li>
                <li><span>Dos d'iguals</span><span>recuperes l'aposta</span></li>
            </ul>
        </details>
    </div>
  </div>
</template>
<style scoped>
/* Phaser (Scale.RESIZE) mesura aquest div: ha d'omplir el pare */
.joc {
    width: 100%;
    height: 100%;
}

.modal-overlay {
    position: fixed;
    inset: 0;
    background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.85));
    backdrop-filter: blur(3px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--space-4);
    z-index: 1000;
    animation: apareix 0.2s ease-out;
}

/* El moble de la màquina: granat amb marc daurat */
.maquina {
    width: min(460px, 100%);
    max-height: 100%;
    overflow-y: auto;
    padding: var(--space-6);
    color: var(--color-text);
    background:
        radial-gradient(ellipse at 50% 0%, rgba(255, 255, 255, 0.08), transparent 60%),
        var(--gradient-wine);
    border: 3px solid var(--color-gold);
    border-radius: 28px 28px 16px 16px;
    box-shadow:
        inset 0 0 0 4px var(--color-wine-dark),
        inset 0 0 0 5px var(--color-gold-dark),
        0 0 0 1px rgba(0, 0, 0, 0.6),
        0 0 40px rgba(246, 220, 139, 0.25),
        0 30px 60px rgba(0, 0, 0, 0.7);
    animation: entra 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.3);
}

/* Rètol daurat amb una fila de bombetes a sobre */
.maquina__retol {
    position: relative;
    margin: calc(var(--space-2) * -1) calc(var(--space-2) * -1) var(--space-4);
    padding: var(--space-6) var(--space-4) var(--space-3);
    text-align: center;
    background: var(--gradient-gold);
    border: 2px solid var(--color-gold-dark);
    border-radius: 20px 20px 8px 8px;
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.5), 0 6px 14px rgba(0, 0, 0, 0.45);
}

.maquina__retol::before {
    content: '';
    position: absolute;
    top: 8px;
    left: 18px;
    right: 18px;
    height: 8px;
    background-image:
        radial-gradient(circle at 7px 4px, #fffbe6 0 2.5px, transparent 3.5px),
        radial-gradient(circle at 7px 4px, #ff5a5a 0 2.5px, transparent 3.5px);
    background-size: 14px 8px;
    background-position: 0 0, 7px 0;
    animation: bombetes-maquina 0.9s steps(2) infinite;
}

.maquina__titol {
    margin: 0;
    font-family: var(--font-pixel);
    font-size: 0.95rem;
    color: var(--color-wine-dark);
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.55);
    letter-spacing: 0.06em;
}

.maquina__nom {
    display: block;
    margin-top: var(--space-1);
    font-size: var(--font-size-sm);
    font-weight: 700;
    color: rgba(42, 29, 4, 0.75);
}

/* Marcador del saldo, com una pantalla de la màquina */
.maquina__marcador {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: var(--space-2);
    margin-bottom: var(--space-4);
    padding: var(--space-2) var(--space-4);
    background: #050505;
    border: 2px solid var(--color-gold-dark);
    border-radius: var(--radius-sm);
    box-shadow: var(--shadow-inset);
}

.maquina__marcador-text {
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
}

.maquina__saldo {
    font-family: var(--font-pixel);
    font-size: var(--font-size-md);
    color: #7dff9d;
    text-shadow: 0 0 8px rgba(125, 255, 157, 0.7);
}

/* La finestra dels rodets */
.maquina__finestra {
    position: relative;
    display: flex;
    gap: var(--space-2);
    justify-content: center;
    padding: var(--space-3);
    background: linear-gradient(180deg, #1a0508, #2b0a10 50%, #1a0508);
    border: 3px solid var(--color-gold);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-inset), 0 0 0 3px var(--color-wine-dark);
    transition: box-shadow var(--transition);
}

.maquina__finestra--guanya {
    animation: guanya 0.7s ease-in-out 3;
}

/* Cada rodet és un cilindre: més fosc a dalt i a baix */
.rodet {
    flex: 1;
    max-width: 110px;
    height: 110px;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    background: linear-gradient(180deg, #b9b2a0 0%, #fffdf6 22%, #ffffff 50%, #fffdf6 78%, #b9b2a0 100%);
    border-radius: var(--radius-sm);
    box-shadow: inset 0 0 12px rgba(0, 0, 0, 0.35);
}

.rodet__simbol {
    font-size: 3.2rem;
    line-height: 1;
    filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.35));
}

.rodet--girant .rodet__simbol {
    animation: gira 0.12s linear infinite;
}

/* La línia de premi: dues fletxes daurades als costats, com a les màquines de veritat.
   La línia de punta a punta només s'encén (en daurat) quan guanyes */
.maquina__linia {
    position: absolute;
    left: 2px;
    right: 2px;
    top: 50%;
    height: 2px;
    margin-top: -1px;
    pointer-events: none;
}

.maquina__linia::before,
.maquina__linia::after {
    content: '';
    position: absolute;
    top: 50%;
    border: 7px solid transparent;
    transform: translateY(-50%);
    filter: drop-shadow(0 0 3px rgba(246, 220, 139, 0.6));
}

.maquina__linia::before {
    left: -2px;
    border-left-color: var(--color-gold-light);
}

.maquina__linia::after {
    right: -2px;
    border-right-color: var(--color-gold-light);
}

.maquina__finestra--guanya .maquina__linia {
    background: linear-gradient(90deg, transparent, var(--color-gold-light) 8% 92%, transparent);
    box-shadow: 0 0 10px rgba(246, 220, 139, 0.9);
    animation: linia 0.7s ease-in-out 3;
}

.maquina__resultat {
    min-height: 1.6em;
    margin: var(--space-4) 0 var(--space-2);
    text-align: center;
    font-weight: 700;
    color: var(--color-text);
}

.maquina__resultat--guanya {
    font-family: var(--font-pixel);
    font-size: var(--font-size-md);
    color: var(--color-gold-light);
    text-shadow: var(--text-glow-gold);
    animation: batega 0.7s ease-in-out 3;
}

.error-tirada {
    margin: 0 0 var(--space-2);
    text-align: center;
    color: #ffb3ad;
    font-weight: 600;
}

/* L'aposta */
.maquina__aposta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    margin: var(--space-3) 0 var(--space-4);
}

.maquina__etiqueta {
    font-weight: 700;
    color: var(--color-gold-light);
}

.maquina__fitxes {
    display: flex;
    gap: var(--space-2);
}

/* Cada aposta ràpida és una fitxa de pòquer */
.fitxa-aposta {
    width: 44px;
    height: 44px;
    border: none;
    border-radius: 50%;
    cursor: pointer;
    font-family: var(--font-body);
    font-weight: 800;
    font-size: var(--font-size-sm);
    color: var(--color-text-on-gold);
    background:
        radial-gradient(circle, var(--color-gold-light) 0 46%, var(--color-gold-dark) 47% 52%, transparent 53%),
        repeating-conic-gradient(#f4efe2 0 15deg, #1d5c3d 15deg 45deg);
    box-shadow: 0 0 0 2px #0b2a1c, 0 3px 6px rgba(0, 0, 0, 0.55);
    transition: transform var(--transition-fast), box-shadow var(--transition-fast);
}

.fitxa-aposta:hover:not(:disabled) {
    transform: translateY(-3px) rotate(-8deg);
}

.fitxa-aposta--triada {
    transform: translateY(-4px);
    box-shadow: 0 0 0 2px var(--color-gold-light), 0 0 16px rgba(246, 220, 139, 0.7), 0 4px 8px rgba(0, 0, 0, 0.55);
}

.fitxa-aposta:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

.maquina__input {
    width: 76px;
    text-align: center;
    font-weight: 700;
}

/* El botó de tirar: un botó d'arcade vermell i gros */
.maquina__accions {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
}

.maquina__tirar {
    min-width: 170px;
    padding: var(--space-4) var(--space-8);
    border: 2px solid #ff9b9b;
    border-radius: var(--radius-pill);
    cursor: pointer;
    font-family: var(--font-pixel);
    font-size: var(--font-size-md);
    color: #fff;
    text-transform: uppercase;
    text-shadow: 0 2px 0 rgba(0, 0, 0, 0.45);
    background: radial-gradient(ellipse at 50% 25%, #ff7a7a, #d42a2a 55%, #8f1111);
    box-shadow:
        0 6px 0 #5e0b0b,
        0 10px 22px rgba(0, 0, 0, 0.55),
        0 0 22px rgba(255, 80, 80, 0.4);
    transition: transform var(--transition-fast), box-shadow var(--transition-fast), filter var(--transition-fast);
}

.maquina__tirar:hover:not(:disabled) {
    filter: brightness(1.1);
}

.maquina__tirar:active:not(:disabled) {
    transform: translateY(5px);
    box-shadow:
        0 1px 0 #5e0b0b,
        0 4px 10px rgba(0, 0, 0, 0.5);
}

.maquina__tirar:disabled {
    cursor: not-allowed;
    filter: grayscale(0.7) brightness(0.8);
}

.maquina__tancar {
    padding: var(--space-3) var(--space-6);
    border: 1px solid var(--color-border-gold);
    border-radius: var(--radius-pill);
    cursor: pointer;
    font-family: var(--font-body);
    font-weight: 700;
    color: var(--color-gold-light);
    background: rgba(0, 0, 0, 0.3);
}

.maquina__tancar:hover:not(:disabled) {
    border-color: var(--color-gold);
    background: rgba(217, 178, 76, 0.12);
}

.maquina__tancar:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

/* La taula de premis, plegada */
.maquina__premis {
    margin-top: var(--space-4);
    padding: var(--space-2) var(--space-3);
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid var(--color-border-gold);
    border-radius: var(--radius-sm);
    font-size: var(--font-size-sm);
}

.maquina__premis summary {
    cursor: pointer;
    font-weight: 700;
    color: var(--color-gold-light);
}

.maquina__premis ul {
    margin: var(--space-2) 0 0;
    padding: 0;
    list-style: none;
}

.maquina__premis li {
    display: flex;
    justify-content: space-between;
    padding: 2px 0;
    border-bottom: 1px dashed rgba(217, 178, 76, 0.2);
}

.boto-so {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 10;
    padding: 8px 12px;
    background: #05110b;
    color: #f6dc8b;
    border: 1px solid #f6dc8b;
    border-radius: 8px;
    cursor: pointer;
}

@keyframes apareix {
    from { opacity: 0; }
}

@keyframes entra {
    from { opacity: 0; transform: translateY(24px) scale(0.92); }
}

@keyframes bombetes-maquina {
    to { background-position: 14px 0, -7px 0; }
}

@keyframes gira {
    0% { transform: translateY(-18%); filter: blur(1.5px); }
    50% { transform: translateY(18%); filter: blur(2px); }
    100% { transform: translateY(-18%); filter: blur(1.5px); }
}

@keyframes guanya {
    50% {
        box-shadow:
            var(--shadow-inset),
            0 0 0 3px var(--color-wine-dark),
            0 0 30px rgba(246, 220, 139, 0.9);
    }
}

@keyframes linia {
    50% { opacity: 0.35; }
}

@keyframes batega {
    50% { transform: scale(1.08); }
}
</style>