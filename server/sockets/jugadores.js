// Importamos los nombres de los eventos compartidos.
const EVENTOS = require('../../shared/eventos');

// Mapa donde almacenaremos los jugadores registrados.
// La clave será el socket.id y el valor serán sus datos.
const jugadores = new Map();

// Función que configura los eventos relacionados con los jugadores.
function configurarJugadores(io, socket) {

    // Registro de un nuevo jugador.
    socket.on(EVENTOS.REGISTRAR_JUGADOR, (datos, responder) => {

        // Función para responder al cliente mediante acknowledgement.
        const responderRegistro = typeof responder === 'function'
            ? responder
            : () => {};

        // Evitamos que un jugador se registre dos veces.
        if (jugadores.has(socket.id)) {
            return responderRegistro({
                ok: false,
                error: 'Ja estàs registrat.'
            });
        }

        // Comprobamos que los datos recibidos sean correctos.
        if (!datos || typeof datos !== 'object') {
            return responderRegistro({
                ok: false,
                error: 'Dades de registre no vàlides.'
            });
        }

        // Validamos el nombre.
        if (typeof datos.nombre !== 'string') {
            return responderRegistro({
                ok: false,
                error: 'Dades de registre no vàlides.'
            });
        }

        const nombre = datos.nombre.trim();

        if (nombre.length < 2 || nombre.length > 20) {
            return responderRegistro({
                ok: false,
                error: 'El nom ha de tenir entre 2 i 20 caràcters.'
            });
        }

        // Comprobamos que el nombre no esté ocupado.
        const nombreOcupado = Array.from(jugadores.values()).some(
            jugador => jugador.nombre.toLowerCase() === nombre.toLowerCase()
        );

        if (nombreOcupado) {
            return responderRegistro({
                ok: false,
                error: "Aquest nom ja està en ús. Tria'n un altre."
            });
        }

        // Validamos el avatar.
        if (
            typeof datos.avatar !== 'string' ||
            !/^[a-z0-9-]{1,30}$/.test(datos.avatar)
        ) {
            return responderRegistro({
                ok: false,
                error: 'Tria un avatar.'
            });
        }

        // Validamos el color hexadecimal.
        if (
            typeof datos.color !== 'string' ||
            !/^#[0-9a-fA-F]{6}$/.test(datos.color)
        ) {
            return responderRegistro({
                ok: false,
                error: 'Tria un color.'
            });
        }

        // Creamos el jugador con todos sus datos.
        const jugador = {
            id: socket.id,
            nombre: nombre,
            avatar: datos.avatar,
            color: datos.color
        };

        // Guardamos el jugador en el Map.
        jugadores.set(socket.id, jugador);

        // Enviamos la lista completa al jugador que acaba de entrar.
        socket.emit(EVENTOS.LISTA_JUGADORES, Array.from(jugadores.values()));

        // Avisamos al resto de jugadores.
        for (const [id] of jugadores) {
            if (id !== socket.id) {
                io.to(id).emit(EVENTOS.JUGADOR_CONECTADO, jugador);
            }
        }

        console.log('Jugador registrado:', jugador);

        // Confirmamos al cliente que el registro ha sido correcto.
        responderRegistro({ ok: true });
    });

    // Detectamos cuándo un jugador pierde la conexión.
    socket.on('disconnect', () => {

        // Comprobamos si el jugador estaba registrado.
        const jugador = jugadores.get(socket.id);

        if (!jugador) {
            return;
        }

        // Eliminamos al jugador del Map.
        jugadores.delete(socket.id);

        console.log('Jugador desconectado:', jugador);

        // Avisamos a los demás jugadores de que ha salido.
        for (const [id] of jugadores) {
            io.to(id).emit(EVENTOS.JUGADOR_DESCONECTADO, socket.id);
        }
    });
}

// Exportamos la función y el Map para que otros módulos puedan utilizarlos.
module.exports = {
    configurarJugadores,
    jugadores
};