<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useChatStore } from '@/stores/chat'
import { useJugadoresStore } from '@/stores/jugadores'
import { useSesionStore } from '@/stores/sesion'
import { buscarZona } from '@/data/zonas'
import { enviarMensaje, LONGITUD_MAXIMA } from '@/services/chat'
import { eventBus } from '@/services/eventBus'
import { usePlegable } from '@/composables/usePlegable'

const chat = useChatStore()
const jugadores = useJugadoresStore()
const sesion = useSesionStore()

// Se puede plegar (JAN-13). Plegado, el título enseña cuántos mensajes hay sin leer.
const { abierto, alternar } = usePlegable('xat')

// El store solo cuenta como «sin leer» los del OTRO canal. Con el chat plegado,
// los del canal que estabas mirando tampoco los has leído: se cuentan aquí.
const nuevosPlegado = ref(0)
watch(
  () => [chat.canalActivo, chat.mensajesActivos.at(-1)?.id],
  ([canal, id], [canalAntes, idAntes]) => {
    if (!abierto.value && canal === canalAntes && id && id !== idAntes) nuevosPlegado.value++
  },
)
watch(abierto, (ahora) => {
  if (ahora) nuevosPlegado.value = 0
})
const sinLeerPlegado = computed(() => chat.totalSinLeer + nuevosPlegado.value)

// Mi zona sale del store de jugadores (la manda el servidor). null = en el pasillo.
const miZona = computed(() => jugadores.buscar(sesion.id)?.zona ?? null)
const nombreMesa = computed(() => {
  const zona = buscarZona(miZona.value)
  return `${zona.icono} ${zona.nombre}`
})

// ── Cambiar de mesa ──
// La conversación de la mesa anterior ya no es la tuya. Y sin mesa, se vuelve al general.
watch(miZona, (nueva, anterior) => {
  if (nueva === anterior) return
  chat.vaciarMesa()
  if (!nueva && chat.canalActivo === 'mesa') chat.cambiarCanal('general')
})

// ── Escribir y enviar ──
const texto = ref('')
const enviando = ref(false)
const error = ref('')
const restantes = computed(() => LONGITUD_MAXIMA - texto.value.length)

async function enviar() {
  if (enviando.value || texto.value.trim() === '') return
  enviando.value = true
  error.value = ''
  const resultado = await enviarMensaje(chat.canalActivo, texto.value)
  enviando.value = false
  if (resultado.ok) texto.value = ''
  else error.value = resultado.error
}

// ── Que Phaser no se coma las teclas ──
// La escena captura W, A, S, D, las flechas y el espacio. Mientras escribes se le avisa
// por el bus (Vue → Phaser) para que deje el teclado libre y el personaje no se mueva.
function alEnfocar() {
  eventBus.emit('teclat:bloquejar', true)
}
function alDesenfocar() {
  eventBus.emit('teclat:bloquejar', false)
}

// ── Bajar solo cuando llegan mensajes ──
const lista = ref(null)

// Solo se baja si ya estabas abajo (si estás leyendo mensajes antiguos, no se te mueve).
function estaAbajo() {
  const el = lista.value
  return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 40
}
async function bajar() {
  await nextTick() // esperar a que Vue pinte el mensaje nuevo
  if (lista.value) lista.value.scrollTop = lista.value.scrollHeight
}

watch(
  () => chat.mensajesActivos.length,
  () => {
    const ultimo = chat.mensajesActivos.at(-1)
    if (estaAbajo() || ultimo?.autor.id === sesion.id) bajar()
  },
)
watch(() => chat.canalActivo, bajar)

function hora(ms) {
  return new Date(ms).toLocaleTimeString('ca', { hour: '2-digit', minute: '2-digit' })
}

onMounted(() => {
  bajar()
})
onUnmounted(() => {
  alDesenfocar() // por si se sale del casino con el cursor en el campo
})
</script>

<template>
  <section class="xat" aria-labelledby="titol-xat">
    <h2 id="titol-xat" class="xat__titol">
      <button
        type="button"
        class="boton-plegar"
        :aria-expanded="abierto"
        aria-controls="contingut-xat"
        @click="alternar"
      >
        <span>
          Xat
          <span v-if="!abierto && sinLeerPlegado" class="xat__nous">
            {{ sinLeerPlegado }}
            <span class="sr-only">sense llegir</span>
          </span>
        </span>
        <span class="boton-plegar__flecha" aria-hidden="true">▾</span>
      </button>
    </h2>

    <div v-show="abierto" id="contingut-xat" class="xat__contingut">
      <!-- Pestañas de canal -->
      <div class="xat__canals" role="tablist" aria-label="Canal del xat">
        <button
          type="button"
          role="tab"
          class="xat__canal"
          :aria-selected="chat.canalActivo === 'general'"
          @click="chat.cambiarCanal('general')"
        >
          🌐 General
          <span v-if="chat.sinLeer.general" class="xat__nous">{{ chat.sinLeer.general }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="xat__canal"
          :aria-selected="chat.canalActivo === 'mesa'"
          :disabled="!miZona"
          :title="miZona ? '' : 'Entra a una zona per parlar amb la seva gent'"
          @click="chat.cambiarCanal('mesa')"
        >
          {{ miZona ? nombreMesa : '🚶 Sense taula' }}
          <span v-if="chat.sinLeer.mesa" class="xat__nous">{{ chat.sinLeer.mesa }}</span>
        </button>
      </div>

      <!-- Mensajes. role="log": el lector de pantalla anuncia los nuevos al final -->
      <ol ref="lista" class="xat__missatges" role="log" aria-live="polite">
        <li v-if="chat.mensajesActivos.length === 0" class="xat__buit">
          Encara no hi ha missatges. Saluda!
        </li>
        <li
          v-for="mensaje in chat.mensajesActivos"
          :key="mensaje.id"
          class="missatge"
          :class="{ 'missatge--meu': mensaje.autor.id === sesion.id }"
        >
          <span class="missatge__cap">
            <span class="missatge__autor" :style="{ color: mensaje.autor.color }">
              {{ mensaje.autor.nombre }}
            </span>
            <time class="missatge__hora" :datetime="new Date(mensaje.hora).toISOString()">
              {{ hora(mensaje.hora) }}
            </time>
          </span>
          <!-- {{ }} escapa el texto: un <script> se ve como texto. NUNCA v-html aquí. -->
          <span class="missatge__text">{{ mensaje.text }}</span>
        </li>
      </ol>

      <form class="xat__form" @submit.prevent="enviar">
        <label for="xat-text" class="sr-only">Missatge</label>
        <input
          id="xat-text"
          v-model="texto"
          class="xat__input"
          type="text"
          autocomplete="off"
          :maxlength="LONGITUD_MAXIMA"
          :placeholder="chat.canalActivo === 'mesa' ? 'Escriu a la taula…' : 'Escriu a tothom…'"
          aria-describedby="xat-restants"
          @focus="alEnfocar"
          @blur="alDesenfocar"
          @keydown.esc="$event.target.blur()"
        />
        <button type="submit" class="xat__enviar" :disabled="enviando || !texto.trim()">
          Envia
        </button>
      </form>
      <p id="xat-restants" class="xat__peu" :class="{ 'xat__peu--poc': restantes < 20 }">
        <span v-if="error" class="xat__error" role="alert">{{ error }}</span>
        <span v-else>{{ restantes }} caràcters</span>
      </p>
    </div>
  </section>
</template>

<style scoped>
.xat {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-height: 0;
  padding: var(--space-4);
  /* Mateix marc daurat que les targetes (BaseCard) */
  background: var(--gradient-surface);
  border: 1px solid var(--color-gold-dark);
  border-radius: var(--radius-lg);
  box-shadow:
    inset 0 0 0 4px rgba(5, 17, 11, 0.9),
    inset 0 0 0 5px var(--color-border-gold),
    var(--shadow-card);
}

.xat__titol {
  margin: 0;
  font-size: var(--font-size-md);
}

.xat__contingut {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.xat__canals {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.xat__canal {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  min-width: 0;
  padding: var(--space-2);
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-family: var(--font-body);
  font-size: var(--font-size-sm);
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.xat__canal[aria-selected='true'] {
  background: var(--gradient-gold);
  color: var(--color-text-on-gold);
}

.xat__canal:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.xat__nous {
  min-width: 1.4em;
  padding: 0 var(--space-1);
  background: var(--color-red);
  border-radius: 999px;
  color: var(--color-text);
  font-size: 0.75rem;
}

.xat__missatges {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  height: 260px;
  margin: 0;
  padding: var(--space-2);
  overflow-y: auto;
  background: var(--color-bg);
  border-radius: var(--radius-sm);
  list-style: none;
}

.xat__buit {
  margin: auto;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.missatge {
  display: flex;
  flex-direction: column;
  max-width: 85%;
  padding: var(--space-1) var(--space-2);
  background: var(--color-surface-raised);
  border-radius: var(--radius-sm);
}

.missatge--meu {
  align-self: flex-end;
  border: 1px solid var(--color-gold);
}

.missatge__cap {
  display: flex;
  gap: var(--space-2);
  align-items: baseline;
  font-size: 0.75rem;
}

.missatge__autor {
  font-weight: 700;
}

.missatge__hora {
  color: var(--color-text-muted);
}

.missatge__text {
  overflow-wrap: anywhere; /* una palabra muy larga no rompe el panel */
}

.xat__form {
  display: flex;
  gap: var(--space-2);
}

.xat__input {
  flex: 1;
  min-width: 0;
  padding: var(--space-2) var(--space-3);
  background: var(--color-bg);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text);
  font-family: var(--font-body);
  font-size: var(--font-size-md);
}

.xat__input:focus {
  border-color: var(--color-gold);
  outline: none;
}

.xat__enviar {
  padding: 0 var(--space-3);
  background: var(--color-gold);
  border: none;
  border-radius: var(--radius-sm);
  color: var(--color-text-on-gold);
  font-family: var(--font-body);
  font-weight: 700;
  cursor: pointer;
}

.xat__enviar:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.xat__peu {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 0.75rem;
  text-align: right;
}

.xat__peu--poc {
  color: var(--color-gold-light);
}

.xat__error {
  color: var(--color-red-light);
}

/* Solo para lectores de pantalla */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
