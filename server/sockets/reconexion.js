const DURACION_GRACIA_MS = 30000;

function crearGestorReconexion({
  duracionMs = DURACION_GRACIA_MS,
  programar = setTimeout,
  cancelar = clearTimeout,
  ahora = Date.now
} = {}) {
  const pendientes = new Map();

  function expirar(usuarioId, registro) {
    if (pendientes.get(usuarioId) !== registro) return;

    pendientes.delete(usuarioId);
    return registro.alExpirar(usuarioId, registro);
  }

  function desconectar(usuarioId, estado, alExpirar) {
    const anterior = pendientes.get(usuarioId);
    if (anterior) cancelar(anterior.temporizador);

    const registro = {
      ...estado,
      expiraEn: ahora() + duracionMs,
      temporizador: null,
      alExpirar
    };
    registro.temporizador = programar(() => {
      return expirar(usuarioId, registro);
    }, duracionMs);

    pendientes.set(usuarioId, registro);
    return registro;
  }

  function obtener(usuarioId) {
    const registro = pendientes.get(usuarioId);
    if (!registro) return null;

    if (ahora() >= registro.expiraEn) {
      expirar(usuarioId, registro);
      return null;
    }

    return registro;
  }

  function recuperar(usuarioId) {
    const registro = obtener(usuarioId);
    if (!registro) return null;

    cancelar(registro.temporizador);
    pendientes.delete(usuarioId);
    return registro;
  }

  return { desconectar, obtener, recuperar };
}

module.exports = {
  DURACION_GRACIA_MS,
  crearGestorReconexion
};
