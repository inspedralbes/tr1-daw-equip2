<script setup>
<<<<<<< HEAD
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { eventBus } from '@/services/eventBus.js'
import { entrarMesaRuleta, apostarRuleta } from '@/services/socket'
=======
import { computed, onMounted, onUnmounted, ref } from 'vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { useRuletaStore } from '@/stores/ruleta'
>>>>>>> origin/dev
import { useSesionStore } from '@/stores/sesion'

<<<<<<< HEAD
=======
// Panel de apuestas de la ruleta (JAN-09). Sale al entrar en la zona 'roulette';
// la ronda empieza cuando te acercas a una de las mesas (MIG-09).
const ruleta = useRuletaStore()
>>>>>>> origin/dev
const sesion = useSesionStore()

// Estado que recibimos del servidor.
const visible = ref(false)
const cargando = ref(false)
const apostando = ref(false)
const error = ref('')
const mesaId = ref('')
const estadoMesa = ref(null)
const resultado = ref(null)

// Datos del formulario de apuestas.
const tipo = ref('color')
const valor = ref('rojo')
const cantidad = ref(1)

// Actualizamos el reloj para mostrar la cuenta atrás.
const ahora = ref(Date.now())
let intervalo = null;

// Opciones disponibles para cada tipo de apuesta.
const opcionesNumero = Array.from({ length: 37 }, (_, i) => ({
    valor: i,
    etiqueta: String(i)
}))

const opcionesPorTipo = {
    numero: opcionesNumero,
    color: [
        { valor: 'rojo', etiqueta: 'Rojo' },
        { valor: 'negro', etiqueta: 'Negro' }
    ],
    paridad: [
        { valor: 'par', etiqueta: 'Par' },
        { valor: 'impar', etiqueta: 'Impar' }
    ],
    mitad: [
        { valor: 'bajo', etiqueta: '1 - 18' },
        { valor: 'alto', etiqueta: '19 - 36' }
    ],
    docena: [
        { valor: 1, etiqueta: 'Primera docena' },
        { valor: 2, etiqueta: 'Segunda docena' },
        { valor: 3, etiqueta: 'Tercera docena' }
    ],
    columna: [
        { valor: 1, etiqueta: 'Primera columna' },
        { valor: 2, etiqueta: 'Segunda columna' },
        { valor: 3, etiqueta: 'Tercera columna' }
    ]
}

// Obtenemos las opciones correspondientes al tipo seleccionado.
const opcionesValor = computed(() => {
    return opcionesPorTipo[tipo.value] || []
})

// Calculamos los segundos que quedan para cerrar las apuestas.
const segundosRestantes = computed(() => {
    if (!estadoMesa.value) return 0

    return Math.max(
        0,
        Math.ceil((estadoMesa.value.cierre - ahora.value) / 1000)
    )
})

// Solo permitimos apostar mientras la ronda está abierta.
const puedeApostar = computed(() => {
    return estadoMesa.value?.estado === 'apostant' &&
        segundosRestantes.value > 0 &&
        !apostando.value
})

// Cuando cambiamos el tipo de apuesta, seleccionamos su primer valor.
watch(tipo, (nuevoTipo) => {
    valor.value = opcionesPorTipo[nuevoTipo][0].valor
})

// Entramos en la mesa cuando Phaser detecta la tecla E.
async function abrirRuleta() {
    if (visible.value || cargando.value) return

    visible.value = true
    cargando.value = true
    error.value = ''
    resultado.value = null

    // Evitamos que el jugador se mueva mientras utiliza la ruleta.
    eventBus.emit('controls:bloquear', true)

    try {
        const respuesta = await entrarMesaRuleta()

        if (!respuesta?.ok) {
            throw new Error(respuesta?.error || 'No se ha podido entrar en la ruleta.')
        }

        mesaId.value = respuesta.mesaId
    } catch (e) {
        error.value = e.message
        eventBus.emit('controls:bloquear', false)
    } finally {
        cargando.value = false
    }
}

// Recibimos el estado compartido de la mesa.
function recibirEstado(estado) {
    estadoMesa.value = estado

<<<<<<< HEAD
    if (estado.mesaId) {
        mesaId.value = estado.mesaId
    }

    // Al comenzar otra ronda, quitamos el resultado anterior.
    if (estado.estado === 'apostant') {
        resultado.value = null
    }
}

// Recibimos el resultado de nuestra mesa y actualizamos los premios.
function recibirResultado(datos) {
    // Ignoramos resultados de otras mesas.
    if (datos.mesaId !== mesaId.value) return

    resultado.value = datos

    // Buscamos nuestras apuestas para actualizar el saldo si hemos ganado.
    for (const apuesta of datos.apuestas) {
        if (
            Number(apuesta.usuarioId) === Number(sesion.usuarioId) &&
            apuesta.pagoCorrecto &&
            apuesta.saldo !== undefined
        ) {
            sesion.actualitzarSaldo(apuesta.saldo)
        }
    }
}

// Enviamos una apuesta al servidor.
async function realizarApuesta() {
    error.value = ''

    if (!puedeApostar.value) return

    const apuesta = {
        tipo: tipo.value,
        valor: valor.value,
        cantidad: Number(cantidad.value)
    }

    // Los valores de número, docena y columna deben ser números.
    if (['numero', 'docena', 'columna'].includes(apuesta.tipo)) {
        apuesta.valor = Number(apuesta.valor)
    }

    apostando.value = true

    try {
        const respuesta = await apostarRuleta(apuesta)

        if (!respuesta?.ok) {
            throw new Error(respuesta?.error || 'No se ha podido realizar la apuesta.')
        }

        // Actualizamos el saldo de la cuenta con el valor del servidor.
        sesion.actualitzarSaldo(respuesta.saldo)

    } catch (e) {
        error.value = e.message
    } finally {
        apostando.value = false
    }
}

// Cerramos el panel y devolvemos el control al jugador.
function cerrarPanel() {
    visible.value = false
    error.value = ''
    eventBus.emit('controls:bloquear', false)
}

onMounted(() => {
    eventBus.on('ruleta:abrir', abrirRuleta)
    eventBus.on('ruleta:estado', recibirEstado)
    eventBus.on('ruleta:resultado', recibirResultado)

    intervalo = setInterval(() => {
        ahora.value = Date.now()
    }, 250)
})

onUnmounted(() => {
    eventBus.off('ruleta:abrir', abrirRuleta)
    eventBus.off('ruleta:estado', recibirEstado)
    eventBus.off('ruleta:resultado', recibirResultado)

    clearInterval(intervalo)
    eventBus.emit('controls:bloquear', false)
})
</script>

<template>
    <section v-if="visible" class="ruleta">
        <header class="ruleta__cabecera">
            <div>
                <h2>Ruleta europea</h2>
                <p>Mesa: {{ mesaId || 'Conectando...' }}</p>
            </div>

            <button
                type="button"
                class="ruleta__cerrar"
                @click="cerrarPanel"
            >
                Cerrar
            </button>
        </header>

        <p v-if="cargando">
            Conectando con la mesa...
        </p>

        <template v-else>
            <p v-if="estadoMesa?.estado === 'apostant'">
                <strong>¡Hagan sus apuestas!</strong>
                Tiempo restante: {{ segundosRestantes }} segundos.
            </p>

            <p v-else-if="estadoMesa?.estado === 'girant'">
                La ruleta está girando...
            </p>

            <p v-else-if="estadoMesa?.estado === 'resolta'">
                Ronda finalizada.
            </p>

            <div v-if="estadoMesa" class="ruleta__apuestas">
                <h3>Apuestas de la mesa</h3>

                <p v-if="estadoMesa.apuestas.length === 0">
                    Todavía no hay apuestas.
                </p>

                <ul v-else>
                    <li
                        v-for="(apuesta, indice) in estadoMesa.apuestas"
                        :key="indice"
                    >
                        {{ apuesta.tipo }}:
                        {{ apuesta.valor }}
                        — {{ apuesta.cantidad }} fichas
                    </li>
                </ul>
            </div>

            <div v-if="resultado" class="ruleta__resultado">
                <h3>Resultado de la ronda</h3>

                <p>
                    Número ganador:
                    <strong>{{ resultado.numero }}</strong>
                    ({{ resultado.color }})
                </p>

                <ul>
                    <li
                        v-for="(apuesta, indice) in resultado.apuestas"
                        :key="indice"
                    >
                        {{ apuesta.jugador }}:
                        {{ apuesta.premio }} fichas de premio
                        <span v-if="!apuesta.pagoCorrecto">
                            (pendiente de pago)
                        </span>
                    </li>
                </ul>
            </div>

            <div class="ruleta__formulario">
                <h3>Realizar apuesta</h3>

                <label>
                    Tipo de apuesta
                    <select v-model="tipo">
                        <option value="numero">Número</option>
                        <option value="color">Color</option>
                        <option value="paridad">Par o impar</option>
                        <option value="mitad">Bajo o alto</option>
                        <option value="docena">Docena</option>
                        <option value="columna">Columna</option>
                    </select>
                </label>

                <label>
                    Selecciona tu apuesta
                    <select v-model="valor">
                        <option
                            v-for="opcion in opcionesValor"
                            :key="opcion.etiqueta"
                            :value="opcion.valor"
                        >
                            {{ opcion.etiqueta }}
                        </option>
                    </select>
                </label>

                <label>
                    Cantidad de fichas
                    <input
                        v-model.number="cantidad"
                        type="number"
                        min="1"
                        max="100"
                    />
                </label>

                <p>Tu saldo: {{ sesion.saldo }} fichas</p>

                <button
                    type="button"
                    :disabled="!puedeApostar"
                    @click="realizarApuesta"
                >
                    {{ apostando ? 'Procesando...' : 'Apostar' }}
                </button>
            </div>
        </template>

        <p v-if="error" class="ruleta__error" role="alert">
            {{ error }}
        </p>
    </section>
=======
// ── Lo que se ve de la ronda ──
const apuestasMesa = computed(() => ruleta.estado?.apostes ?? [])
const miTotal = computed(() => ruleta.totalDe(sesion.usuarioId)) // el servidor apunta por cuenta
const resultado = computed(() => (ruleta.fase === 'resultat' ? ruleta.estado.resultat : null))
const mio = computed(() =>
  ruleta.miResultado?.ronda === ruleta.estado?.ronda ? ruleta.miResultado : null,
)

// Cada número al seu lloc del tapet, com a la taula de veritat: el 0 a l'esquerra
// i després columnes de tres (3, 2, 1 de dalt a baix; 6, 5, 4...)
function posicio(n) {
  if (n === 0) return { gridColumn: 1, gridRow: '1 / 4' }
  return { gridColumn: Math.ceil(n / 3) + 1, gridRow: 3 - ((n - 1) % 3) }
}
</script>

<template>
  <section class="ruleta" aria-labelledby="titol-ruleta">
    <header class="ruleta__cap">
      <h2 id="titol-ruleta" class="ruleta__titol">
        <span class="ruleta__nom">Ruleta</span>
        <span v-if="ruleta.estado" class="ruleta__ronda">ronda {{ ruleta.estado.ronda }}</span>
      </h2>
      <!-- aria-live solo en el cambio de fase: la cuenta atrás no se lee cada segundo -->
      <p v-if="ruleta.fase" class="ruleta__fase" :class="`ruleta__fase--${ruleta.fase}`">
        <span aria-live="polite">{{ TEXTO_FASE[ruleta.fase] }}</span>
        <span
          v-if="ruleta.fase === 'apostes'"
          class="ruleta__segons"
          :class="{ 'ruleta__segons--poc': segundos <= 5 }"
        >{{ segundos }} s</span>
      </p>
    </header>

    <!-- El servidor et posa a la taula quan hi ets a prop (MIG-09) -->
    <p v-if="!ruleta.estado" class="buit">Apropa't a una de les taules per jugar.</p>

    <template v-else>
      <!-- El marcador: la roda gira mentre corre la bola i després surt el número -->
      <div class="marcador">
        <span class="roda" :class="{ 'roda--gira': ruleta.fase === 'girant' }" aria-hidden="true"></span>

        <div v-if="resultado" class="resultat" role="status">
          <p class="resultat__numero">
            <span class="casella" :class="`num--${resultado.color}`">{{ resultado.numero }}</span>
            <span class="resultat__color">{{ resultado.color }}</span>
          </p>
          <p class="resultat__saldo">Saldo: {{ sesion.saldo.toLocaleString('ca') }} 🪙</p>
          <p v-if="mio && mio.premio > 0" class="resultat__meu resultat__meu--guany">
            Has guanyat {{ mio.premio.toLocaleString('ca') }} fitxes!
          </p>
          <p v-else-if="mio" class="resultat__meu resultat__meu--perdua">
            Has perdut {{ mio.apostado.toLocaleString('ca') }} fitxes.
          </p>
        </div>
        <p v-else-if="ruleta.fase === 'girant'" class="marcador__text">No va més!</p>
        <p v-else class="marcador__text">Fes la teva aposta</p>
      </div>

      <!-- Formulario de apuesta: se bloquea entero fuera de la fase de apuestas -->
      <form class="aposta" @submit.prevent="enviar">
        <fieldset :disabled="!ruleta.puedoApostar || enviando" class="aposta__camps">
          <legend class="sr-only">La teva aposta</legend>

          <!-- El tapet: el 0 a l'esquerra i els números en columnes de tres -->
          <div class="numeros" role="group" aria-label="Número">
            <button
              v-for="n in NUMEROS"
              :key="n"
              type="button"
              class="numero"
              :class="`num--${colorDe(n)}`"
              :style="posicio(n)"
              :aria-pressed="esElegida('numero', n)"
              :aria-label="`Número ${n}`"
              @click="elegir('numero', n)"
            >
              {{ n }}
            </button>
          </div>

          <!-- A sota, les apostes de fora: color i parell o senar -->
          <div class="aposta__grup" role="group" aria-label="Color i parell o senar">
            <button
              type="button"
              class="opcio opcio--vermell"
              :aria-pressed="esElegida('color', 'vermell')"
              @click="elegir('color', 'vermell')"
            >
              Vermell
            </button>
            <button
              type="button"
              class="opcio opcio--negre"
              :aria-pressed="esElegida('color', 'negre')"
              @click="elegir('color', 'negre')"
            >
              Negre
            </button>
            <button
              type="button"
              class="opcio"
              :aria-pressed="esElegida('paritat', 'parell')"
              @click="elegir('paritat', 'parell')"
            >
              Parell
            </button>
            <button
              type="button"
              class="opcio"
              :aria-pressed="esElegida('paritat', 'senar')"
              @click="elegir('paritat', 'senar')"
            >
              Senar
            </button>
          </div>

          <!-- L'import: fitxes de pòquer (o escrit) i apostar -->
          <div class="aposta__import" role="group" aria-label="Fitxes">
            <button
              v-for="importe in IMPORTES"
              :key="importe"
              type="button"
              class="fitxa"
              :aria-pressed="cantidad === importe"
              @click="cantidad = importe"
            >
              {{ importe }}
            </button>
            <label class="sr-only" for="ruleta-import">Fitxes a apostar</label>
            <input
              id="ruleta-import"
              v-model.number="cantidad"
              class="aposta__input"
              type="number"
              min="1"
              :max="APUESTA_MAXIMA"
              @focus="bloquearTeclado(true)"
              @blur="bloquearTeclado(false)"
              @keydown.esc="$event.target.blur()"
            />
          </div>

          <BaseButton type="submit" class="aposta__enviar" :disabled="!!errorApuesta">
            {{
              seleccion
                ? `Aposta ${cantidad} a ${describir(seleccion).toLowerCase()}`
                : 'Tria una aposta'
            }}
          </BaseButton>
        </fieldset>
        <p v-if="error" class="aposta__error" role="alert">{{ error }}</p>
        <p v-else-if="ruleta.puedoApostar && seleccion && errorApuesta" class="aposta__avis">
          {{ errorApuesta }}
        </p>
      </form>

      <!-- Apuestas de la mesa (las mías y las de los demás) -->
      <h3 class="subtitol">
        Apostes de la taula
        <span v-if="miTotal" class="subtitol__meu">· tu: {{ miTotal }} 🪙</span>
      </h3>
      <ul v-if="apuestasMesa.length" class="apostes">
        <li
          v-for="(a, i) in apuestasMesa"
          :key="i"
          class="aposta-fila"
          :class="{ 'aposta-fila--meva': a.jugadorId === sesion.usuarioId }"
        >
          <span class="aposta-fila__nom" :style="{ color: a.color }">{{ a.nombre }}</span>
          <span>{{ describir(a) }}</span>
          <span class="aposta-fila__import">{{ a.quantitat }} 🪙</span>
        </li>
      </ul>
      <p v-else class="buit">Ningú no ha apostat encara.</p>
    </template>
  </section>
>>>>>>> origin/dev
</template>

<style scoped>
/* La taula: el mateix tapet que el blackjack (verd, cantell de fusta i filet daurat),
   però rectangular, com les taules de ruleta */
.ruleta {
<<<<<<< HEAD
    margin-top: 16px;
    padding: 20px;
    color: var(--color-text, #ffffff);
    background: #17251e;
    border: 2px solid var(--color-gold, #d4a017);
    border-radius: 12px;
=======
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4) var(--space-4);
  background:
    radial-gradient(rgba(255, 255, 255, 0.035) 1px, transparent 1px) 0 0 / 4px 4px,
    radial-gradient(ellipse at 50% 0%, var(--color-felt-light), var(--color-felt) 55%, var(--color-felt-dark));
  border: 2px solid var(--color-gold-dark);
  border-radius: var(--radius-md);
  box-shadow:
    0 0 0 5px #4a2412,
    0 0 0 6px var(--color-gold-dark),
    inset 0 0 40px rgba(0, 0, 0, 0.45),
    0 14px 34px rgba(0, 0, 0, 0.6);
>>>>>>> origin/dev
}

.ruleta__cabecera {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}

<<<<<<< HEAD
.ruleta__cabecera h2 {
    margin: 0;
}

.ruleta__cabecera p {
    margin: 5px 0;
}

.ruleta__cerrar {
    padding: 8px 12px;
=======
.ruleta__titol {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  margin: 0;
}

.ruleta__nom {
  font-family: var(--font-pixel);
  font-size: var(--font-size-md);
  background: var(--gradient-gold);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 2px 0 rgba(0, 0, 0, 0.6));
}

.ruleta__ronda {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  font-weight: 600;
}

/* La fase, en una pastilla; el compte enrere en una fitxa daurada (vermella al final) */
.ruleta__fase {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  padding: var(--space-1) var(--space-3);
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid var(--color-border-gold);
  border-radius: var(--radius-pill);
  font-size: var(--font-size-sm);
  font-weight: 700;
>>>>>>> origin/dev
}

.ruleta__apuestas,
.ruleta__resultado,
.ruleta__formulario {
    margin-top: 16px;
    padding: 14px;
    background: #24382e;
    border-radius: 8px;
}

.ruleta__formulario {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

<<<<<<< HEAD
.ruleta__formulario h3 {
    margin: 0;
}

.ruleta__formulario label {
    display: flex;
    flex-direction: column;
    gap: 6px;
=======
.ruleta__segons {
  min-width: 2.6em;
  padding: 0 var(--space-2);
  background: var(--gradient-gold);
  border-radius: var(--radius-pill);
  color: var(--color-text-on-gold);
  font-family: var(--font-pixel);
  text-align: center;
}

.ruleta__segons--poc {
  background: var(--color-red);
  color: var(--color-text);
}

/* El marcador: la roda a l'esquerra i el que passa a la dreta */
.marcador {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: 72px;
  padding: var(--space-2) var(--space-3);
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(246, 220, 139, 0.2);
  border-radius: var(--radius-sm);
}

.marcador__text {
  margin: 0;
  color: var(--color-gold-light);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

/* La roda: 37 caselles (el 0 verd), el cantell de fusta i el botó del mig daurat */
.roda {
  flex: none;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background:
    radial-gradient(circle, var(--color-gold-light) 0 12%, #2a1408 13% 30%, var(--color-gold-dark) 31% 34%, transparent 35%),
    conic-gradient(var(--color-felt-light) 0 9.73deg, transparent 9.73deg),
    repeating-conic-gradient(var(--color-red) 0 9.73deg, #111 9.73deg 19.46deg);
  box-shadow:
    0 0 0 3px #4a2412,
    0 0 0 4px var(--color-gold-dark),
    0 4px 10px rgba(0, 0, 0, 0.5);
}

.roda--gira {
  animation: girar 1.1s linear infinite;
}

.resultat {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1) var(--space-2);
>>>>>>> origin/dev
}

.ruleta__formulario select,
.ruleta__formulario input,
.ruleta__formulario button {
    padding: 9px;
    border-radius: 6px;
}

<<<<<<< HEAD
.ruleta__formulario button {
    cursor: pointer;
    font-weight: bold;
}

.ruleta__formulario button:disabled {
    cursor: not-allowed;
    opacity: 0.5;
}

.ruleta__error {
    color: #ff8585;
=======
.resultat__numero {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

/* El número que ha sortit, com una casella de la roda */
.casella {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 2px solid #f4efe2;
  border-radius: 50%;
  box-shadow: 0 0 14px rgba(246, 220, 139, 0.55);
  color: #fff;
  font-family: var(--font-pixel);
  font-size: var(--font-size-md);
  animation: cartell 0.35s ease-out;
}

.resultat__color {
  color: var(--color-text);
  font-weight: 700;
  text-transform: capitalize;
}

.resultat__saldo {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

/* Com al blackjack: guanyar en daurat i perdre en vermell */
.resultat__meu {
  flex-basis: 100%;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  font-weight: 700;
  text-align: center;
  animation: cartell 0.35s ease-out;
}

.resultat__meu--guany {
  background: var(--gradient-gold);
  box-shadow: 0 0 16px rgba(246, 220, 139, 0.5);
  color: var(--color-text-on-gold);
}

.resultat__meu--perdua {
  background: rgba(69, 16, 26, 0.85);
  border: 1px solid var(--color-red-light);
  color: var(--color-red-light);
}

.aposta__camps {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: none;
}

/* Fora de la fase d'apostes: tot apagat */
.aposta__camps:disabled {
  opacity: 0.55;
}

.aposta__camps:disabled button {
  cursor: not-allowed;
}

/* El tapet de números: 13 columnes (el 0 i 12 de tres) amb filets daurats */
.numeros {
  display: grid;
  grid-template-columns: 1.3fr repeat(12, 1fr);
  grid-template-rows: repeat(3, 28px);
  gap: 2px;
  padding: 3px;
  border: 1px solid rgba(246, 220, 139, 0.45);
  border-radius: var(--radius-sm);
}

.numero,
.opcio {
  border: 1px solid rgba(246, 220, 139, 0.35);
  border-radius: 3px;
  color: #fff;
  font-family: var(--font-body);
  font-weight: 800;
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.6);
  cursor: pointer;
  transition:
    transform var(--transition-fast),
    box-shadow var(--transition-fast);
}

.numero {
  padding: 0;
  font-size: 0.72rem;
}

.numero.num--verd {
  border-radius: 14px 3px 3px 14px;
}

.num--vermell {
  background: var(--color-red);
}

.num--negre {
  background: #141414;
}

.num--verd {
  background: var(--color-felt-light);
}

.aposta__grup {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 2px;
}

.opcio {
  padding: var(--space-2) 0;
  background: rgba(0, 0, 0, 0.25);
  font-size: var(--font-size-sm);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.opcio--vermell {
  background: var(--color-red);
}

.opcio--negre {
  background: #141414;
}

/* Triada: anell daurat que brilla i una mica més gran (no només el color) */
.numero[aria-pressed='true'],
.opcio[aria-pressed='true'] {
  position: relative;
  z-index: 1;
  transform: scale(1.12);
  box-shadow:
    0 0 0 2px var(--color-gold-light),
    0 0 12px rgba(246, 220, 139, 0.8);
}

.aposta__import {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
}

/* Fitxes de pòquer, com les del blackjack i l'escurabutxaques */
.fitxa {
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  font-family: var(--font-body);
  font-weight: 800;
  font-size: 0.72rem;
  color: var(--color-text-on-gold);
  background:
    radial-gradient(circle, var(--color-gold-light) 0 46%, var(--color-gold-dark) 47% 52%, transparent 53%),
    repeating-conic-gradient(#f4efe2 0 15deg, #1d5c3d 15deg 45deg);
  box-shadow: 0 0 0 2px #0b2a1c, 0 3px 6px rgba(0, 0, 0, 0.55);
  transition:
    transform var(--transition-fast),
    box-shadow var(--transition-fast);
}

.fitxa:hover:not(:disabled) {
  transform: translateY(-3px) rotate(-8deg);
}

.fitxa[aria-pressed='true'] {
  transform: translateY(-4px);
  box-shadow:
    0 0 0 2px var(--color-gold-light),
    0 0 16px rgba(246, 220, 139, 0.7),
    0 4px 8px rgba(0, 0, 0, 0.55);
}

.aposta__input {
  width: 64px;
  margin-left: var(--space-2);
  text-align: center;
  font-weight: 700;
}

.aposta__enviar {
  width: 100%;
}

.aposta__error,
.aposta__avis {
  margin: var(--space-2) 0 0;
  font-size: var(--font-size-sm);
  text-align: center;
}

.aposta__error {
  color: var(--color-red-light);
}

.aposta__avis {
  color: var(--color-text-muted);
}

/* «Apostes de la taula», entre filets daurats, com el lema del blackjack */
.subtitol {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  color: rgba(246, 220, 139, 0.75);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  white-space: nowrap;
}

.subtitol::before,
.subtitol::after {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(246, 220, 139, 0.5), transparent);
}

.subtitol__meu {
  color: var(--color-gold-light);
  letter-spacing: 0.04em;
}

.apostes {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  max-height: 120px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
  font-size: var(--font-size-sm);
}

.aposta-fila {
  display: grid;
  grid-template-columns: 1fr auto auto;
  gap: var(--space-3);
  padding: var(--space-1) var(--space-2);
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(246, 220, 139, 0.15);
  border-radius: var(--radius-sm);
}

.aposta-fila--meva {
  border-color: var(--color-gold);
  box-shadow: inset 3px 0 0 var(--color-gold);
}

.aposta-fila__nom {
  overflow: hidden;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.aposta-fila__import {
  color: var(--color-gold-light);
  font-weight: 700;
}

.buit {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  text-align: center;
}

@keyframes girar {
  to {
    transform: rotate(1turn);
  }
}

@keyframes cartell {
  from {
    opacity: 0;
    transform: scale(0.85);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* Pantalles baixes (portàtil): la taula més petita perquè es vegi el joc a sobre */
@media (max-height: 820px) {
  .ruleta {
    gap: var(--space-2);
  }

  .marcador {
    min-height: 60px;
  }

  .roda {
    width: 40px;
    height: 40px;
  }

  .numeros {
    grid-template-rows: repeat(3, 24px);
  }

  .apostes {
    max-height: 64px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .roda--gira,
  .casella,
  .resultat__meu {
    animation: none;
  }
>>>>>>> origin/dev
}
</style>
