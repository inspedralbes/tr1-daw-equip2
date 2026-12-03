// Dirección del servidor, compartida por Socket.IO (socket.js) y la API HTTP (api.js).
// Docker la pasa en VITE_SERVER_URL (en producción, PUBLIC_URL). Fuera de Docker, el servidor local.
export const URL_SERVIDOR = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3000'
