// Prova opcional amb Chrome i dispositius sintètics. No necessita comptes reals.
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { Server } = require('socket.io');
const registrar = require('../senyalitzacio-webrtc');
const { jugadores } = require('../server/sockets/jugadores');
const { actualitzarParelles } = require('../server/sockets/proximitat');

const fitxers = {
  '/vue.js': 'client/node_modules/vue/dist/vue.esm-browser.js',
  '/sala.js': 'client/src/composables/useSalaVideo.js',
  '/veu.js': 'client/src/services/detectorVeu.js',
  '/prova.js': 'test/jor10-navegador.mjs'
};
const server = http.createServer((req, res) => {
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html');
    return res.end(`<script type="importmap">{"imports":{"vue":"/vue.js"}}</script>
      <script src="/socket.io/socket.io.js"></script>
      <script type="module" src="/prova.js"></script>`);
  }
  if (req.url === '/resultat' && req.method === 'POST') {
    let missatge = '';
    req.on('data', dades => { missatge += dades; });
    req.on('end', () => {
      console.log(missatge);
      res.end();
      if (missatge === 'OK' || missatge.startsWith('ERROR')) acabar(missatge === 'OK');
    });
    return;
  }
  if (!Object.hasOwn(fitxers, req.url)) return res.writeHead(404).end();
  res.setHeader('Content-Type', 'text/javascript');
  fs.createReadStream(fitxers[req.url]).pipe(res);
});
const io = new Server(server);
io.on('connection', socket => {
  const { nom, zona, x } = socket.handshake.auth;
  socket.data.usuari = { nom };
  jugadores.set(socket.id, { id: socket.id, estado: 'casino', zona, x, y: 500 });
  registrar(io, socket);
  if (zona === 'bar') actualitzarParelles(io, jugadores);
  socket.on('disconnect', () => jugadores.delete(socket.id));
});

let chrome;
const limit = setTimeout(() => acabar(false), 120000);
function acabar(ok) {
  clearTimeout(limit);
  process.exitCode = ok ? 0 : 1;
  io.close();
  chrome?.kill();
}
server.listen(0, '127.0.0.1', () => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'jor10-'));
  chrome = spawn(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless', '--no-first-run', '--use-fake-device-for-media-stream',
    '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    '--use-fake-ui-for-media-stream', '--user-data-dir=' + perfil,
    'http://127.0.0.1:' + server.address().port
  ], { stdio: 'ignore' });
  chrome.on('error', error => { console.error(error); acabar(false); });
  chrome.on('exit', () => {
    fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 });
    if (process.exitCode == null) acabar(false);
  });
});
