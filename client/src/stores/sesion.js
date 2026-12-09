import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { socket, conectar, desconectar, emitirConRespuesta } from '@/services/socket'
import EVENTOS from '@/services/eventos'
import * as auth from '@/services/auth'

// Donde se guarda el token para no tener que volver a iniciar sesión al recargar (JAN-08).
const CLAVE_TOKEN = 'casinoplaza.token'

// localStorage puede fallar (modo privado, almacenamiento bloqueado): nunca debe romper la app.
function leerToken() {
  try {
    return localStorage.getItem(CLAVE_TOKEN)
  } catch {
    return null
  }
}
function guardarToken(valor) {
  try {
    if (valor) localStorage.setItem(CLAVE_TOKEN, valor)
    else localStorage.removeItem(CLAVE_TOKEN)
  } catch {
    // Sin almacenamiento la sesión funciona igual, solo que no sobrevive a un F5.
  }
}

// Store de sesión: quién soy yo.
// Dos niveles: la CUENTA (token, nombre, saldo: JAN-08) y la PARTIDA (socket, avatar, color: JAN-02).
export const useSesionStore = defineStore('sesion', () => {
  // ── Estado ──
  // Cuenta (JAN-08)
  const token = ref(null)
  const usuarioId = ref(null) // id de la cuenta en la base de datos
  const nombre = ref('')
  const saldo = ref(0)
  const foto = ref(null)
  const sesionComprobada = ref(false) // ya se ha mirado si había un token guardado
  // Partida (JAN-02)
  const id = ref(null) // id del socket: el servidor identifica al jugador con él
  const avatar = ref(null)
  const color = ref(null)
  const conectado = ref(false)
  const error = ref(null)

  // ── Getters ──
  const autenticado = computed(() => token.value !== null)
  const haEntrado = computed(() => conectado.value && nombre.value !== '')

  // Si se cae la conexión (servidor reiniciado, wifi...), la sesión lo refleja.
  socket.on('disconnect', () => {
    conectado.value = false
  })

  // ── Acciones de la cuenta (JAN-08) ──

  // Guarda lo que devuelve el servidor al registrarse, iniciar sesión o comprobar el token.
  function establecerCuenta(nuevoToken, usuari) {
    token.value = nuevoToken
    usuarioId.value = usuari.id
    nombre.value = usuari.nom
    saldo.value = usuari.saldo ?? 0
    foto.value = usuari.foto ?? null
    guardarToken(nuevoToken)
  }

  // Actualitzem el saldo amb el valor retornat pel servidor.
  function actualitzarSaldo(nouSaldo) {
      saldo.value = nouSaldo
  }

  // Actualitzar la foto de perfil de l'usuari.
  function actualitzarFoto(novaFoto) {
  foto.value = novaFoto
  }

  // Las dos lanzan el error (con el mensaje ya traducido) para que el formulario lo enseñe.
  async function registrarse(datos) {
    const { token: nuevo, usuari } = await auth.registrar(datos)
    establecerCuenta(nuevo, usuari)
  }

  async function iniciarSesion(datos) {
    const { token: nuevo, usuari } = await auth.iniciarSesion(datos)
    establecerCuenta(nuevo, usuari)
  }

  // Al abrir la app: si hay un token guardado, se pide el perfil al servidor.
  // Solo se hace una vez; si el token ha caducado o no vale, se borra.
  async function restaurarSesion() {
    if (sesionComprobada.value) return
    sesionComprobada.value = true
    const guardado = leerToken()
    if (!guardado) return
    try {
      const { usuari } = await auth.obtenerPerfil(guardado)
      establecerCuenta(guardado, usuari)
    } catch (e) {
      // Si el servidor está apagado (estado 0) se conserva el token para la próxima vez.
      if (e.estado !== 0) guardarToken(null)
    }
  }

  // Cierra la sesión de la cuenta: sale de la partida y olvida el token.
  function cerrarSesion() {
    salir()
    token.value = null
    usuarioId.value = null
    nombre.value = ''
    saldo.value = 0
    foto.value = null
    guardarToken(null)
  }

  // ── Acciones de la partida (JAN-02) ──

  // Conecta con el servidor y registra al jugador con el nombre de la cuenta.
  // Si algo falla, deja el mensaje en `error` y lanza el error para que la vista no navegue.
  async function entrar(datos) {
    error.value = null
    try {
      id.value = await conectar(token.value)
    } catch (e) {
      error.value = "No s'ha pogut connectar amb el servidor."
      throw e
    }

    let respuesta
    try {
      respuesta = await emitirConRespuesta(EVENTOS.REGISTRAR_JUGADOR, {
        nombre: nombre.value,
        avatar: datos.avatar,
        color: datos.color,
      })
    } catch (e) {
      desconectar()
      error.value = 'El servidor no respon. Torna-ho a provar.'
      throw e
    }

    // El servidor ha rechazado el registro (nombre ya conectado en otra pestaña...).
    // Se desconecta para que el siguiente intento empiece de cero.
    if (!respuesta?.ok) {
      desconectar()
      error.value = respuesta?.error ?? "No s'ha pogut entrar."
      throw new Error(error.value)
    }

    avatar.value = datos.avatar
    color.value = datos.color
    conectado.value = true
  }

  // Sale de la partida pero sigue con la sesión de la cuenta abierta.
  function salir() {
    desconectar()
    id.value = null
    avatar.value = null
    color.value = null
    conectado.value = false
    error.value = null
  }

  return {
    token,
    usuarioId,
    nombre,
    saldo,
    sesionComprobada,
    id,
    avatar,
    color,
    foto,
    conectado,
    error,
    autenticado,
    haEntrado,
    actualitzarFoto,
    registrarse,
    iniciarSesion,
    actualitzarSaldo,
    restaurarSesion,
    cerrarSesion,
    entrar,
    salir,
  }
})
