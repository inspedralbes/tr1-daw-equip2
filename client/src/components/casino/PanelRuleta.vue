<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { eventBus } from '@/services/eventBus.js'
import { entrarMesaRuleta, apostarRuleta } from '@/services/socket'
import { useSesionStore } from '@/stores/sesion'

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
</template>

<style scoped>
.ruleta {
    margin-top: 16px;
    padding: 20px;
    color: var(--color-text, #ffffff);
    background: #17251e;
    border: 2px solid var(--color-gold, #d4a017);
    border-radius: 12px;
}

.ruleta__cabecera {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}

.ruleta__cabecera h2 {
    margin: 0;
}

.ruleta__cabecera p {
    margin: 5px 0;
}

.ruleta__cerrar {
    padding: 8px 12px;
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

.ruleta__formulario h3 {
    margin: 0;
}

.ruleta__formulario label {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.ruleta__formulario select,
.ruleta__formulario input,
.ruleta__formulario button {
    padding: 9px;
    border-radius: 6px;
}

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
}
</style>
