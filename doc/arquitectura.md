# Arquitectura

Com s'interrelacionen les peces de CasinoPlaza, en local i a producció. És l'entregable del kick-off «diagrama del sistema amb Docker» (KO-01). El detall de cada peça és al seu document, enllaçat a cada apartat.

## Peces

| Peça | Tecnologia | On és | Què fa |
|---|---|---|---|
| **Client** | Vue 3, Pinia i Vue Router; Phaser 4 per al mapa; Vite | [`client/`](../client) | Les pantalles (entrada, lobby, casino i resum), el mapa 2D amb els avatars i la videotrucada |
| **Servidor** | Node.js 22, Express 5 i Socket.IO 4.8 | [`server/`](../server), [`shared/`](../shared), [`db/`](../db) i [`senyalitzacio-webrtc.js`](../senyalitzacio-webrtc.js) | L'estat de la sala en memòria (jugadors, estats i zones), l'API HTTP i la senyalització del vídeo |
| **Base de dades** | MySQL 8.4 | [`docker/mysql/init/`](../docker/mysql/init) | Usuaris, partides, apostes, sessions al casino i coincidències ([model](model-er.md), JOR-02). El servidor hi desa els comptes del login (MIG-07) i el saldo de fitxes |
| **TURN** | coturn 4.19 | [`deploy/coturn/`](../deploy/coturn) | Fa de pont per al vídeo quan dos navegadors no es poden connectar directament ([HUG-07](desplegament.md#servidor-turn-hug-07)). Només a producció |
| **Nginx del servidor** | Nginx i Let's Encrypt | [`deploy/nginx/casinoplaza.conf`](../deploy/nginx/casinoplaza.conf) | L'HTTPS i el proxy cap als contenidors. Només a producció |

## Producció

Tot corre al servidor `g2.daw.inspedralbes.cat`, un VPS de Hetzner, amb [`docker-compose.prod.yml`](../docker-compose.prod.yml). Des de fora només s'hi arriba pels ports oberts a `ufw` ([desplegament](desplegament.md#tallafocs)).

```mermaid
flowchart LR
  nav["Navegador<br/>Vue + Phaser"]
  altres["Navegadors dels<br/>companys de taula"]

  subgraph vps["Servidor g2 · VPS de Hetzner"]
    nginx["Nginx del servidor<br/>HTTPS amb Let's Encrypt<br/>ports 80 i 443"]

    subgraph compose["docker-compose.prod.yml"]
      client["client<br/>Nginx amb el build de Vue<br/>127.0.0.1:8080"]
      server["server<br/>Node + Express + Socket.IO<br/>127.0.0.1:3000"]
      db[("db<br/>MySQL 8.4<br/>sense ports")]
      coturn["coturn<br/>xarxa del servidor<br/>3478, 5349 i 49160-49200"]
    end

    voldb[("volum<br/>db_data")]
    volup[("volum<br/>uploads")]
  end

  nav -- "HTTPS" --> nginx
  nginx -- "/" --> client
  nginx -- "/socket.io/ (WebSocket)<br/>/api/ i /uploads/" --> server
  server -- "xarxa interna de Docker" --> db
  db --- voldb
  server --- volup
  nav -. "STUN i TURN" .-> coturn
  nav -. "vídeo directe (WebRTC)" .- altres
```

- **Un sol domini i un sol port (443).** Nginx reparteix les peticions segons la ruta: `/` va al client i `/socket.io/`, `/api/` i `/uploads/`, al servidor. Així no hi ha problemes de CORS ni de certificats.
- **Els contenidors només escolten a `127.0.0.1`.** Des de fora no s'hi pot arribar sense passar per Nginx. MySQL ni tan sols publica ports: només el veu el servidor, per la xarxa interna de Docker.
- **coturn fa servir la xarxa del servidor** (`network_mode: host`), perquè necessita un rang de ports UDP. El tallafocs s'hi aplica igual.
- **Les dades que s'han de conservar** són en volums: la BD (`db_data`) i les fotos de perfil (`uploads`). La resta es pot tornar a crear en cada desplegament.
- **Si un contenidor cau, es torna a aixecar sol** (`restart: unless-stopped`), i els healthchecks diuen si cada peça funciona.

## En local

Cadascú aixeca el mateix sistema al seu ordinador amb `docker compose up` ([README](../README.md#desenvolupament-en-local-docker)), amb [`docker-compose.yml`](../docker-compose.yml).

```mermaid
flowchart LR
  nav["Navegador"]
  codi["Codi del repositori"]

  subgraph pc["El teu ordinador · docker-compose.yml"]
    client["client<br/>Vite amb recàrrega en calent<br/>localhost:5173"]
    server["server<br/>Node amb nodemon<br/>localhost:3000"]
    db[("db<br/>MySQL 8.4 amb dades de prova<br/>localhost:3307")]
    adminer["adminer<br/>per mirar la BD<br/>localhost:8080"]
  end

  nav -- "pàgines" --> client
  nav -- "Socket.IO i /api/" --> server
  server --> db
  adminer --> db
  codi -. "muntat com a volum" .-> client
  codi -. "muntat com a volum" .-> server
```

Diferències amb producció:

- **No hi ha Nginx ni HTTPS.** El navegador parla directament amb Vite (`5173`) i amb el servidor (`3000`). `localhost` compta com a lloc segur, així que la càmera funciona igual.
- **El codi no es copia a les imatges:** es munta des de l'ordinador, i en desar un fitxer el client i el servidor es recarreguen sols.
- **La BD té dades de prova** (`02-dades-prova.sql`: 5 usuaris amb la contrasenya `Prova1234`). A producció només hi ha l'esquema.
- **No hi ha TURN.** A la mateixa xarxa, el vídeo es connecta directament.

## Com parlen les peces

| De → a | Com | Per a què | Document |
|---|---|---|---|
| Client → servidor | Socket.IO (WebSocket) | Entrar a la sala, la llista de jugadors, els estats (lobby i casino) i les zones | [`shared/protocol-v1.md`](../shared/protocol-v1.md) (MIG-02) |
| Client → servidor | HTTP, `/api/` | `/api/health` i el login: `/api/auth/registre`, `/api/auth/login` i `/api/auth/jo` (MIG-07). El token que en surt també cal per connectar-se al Socket.IO | [`api.md`](api.md) |
| Client → servidor → client | Socket.IO | Senyalització del vídeo: el servidor reenvia l'oferta, la resposta i els candidats ICE només dins de la mateixa sala de vídeo | [`protocol-webrtc.md`](protocol-webrtc.md) (JOR-01) |
| Client ↔ client | WebRTC en malla | El vídeo i l'àudio de la taula. **No passen pel servidor**: cada navegador envia el seu vídeo a cada company | [`protocol-webrtc.md`](protocol-webrtc.md) |
| Client → coturn | STUN i TURN | Saber la IP pública i, si no hi ha connexió directa, fer passar el vídeo pel servidor | [`desplegament.md`](desplegament.md#servidor-turn-hug-07) (HUG-07) |
| Vue ↔ Phaser | Bus d'esdeveniments, dins del navegador | El mapa avisa Vue quan està preparat i Vue li passa el perfil del jugador | [`bus-esdeveniments.md`](bus-esdeveniments.md) |
| Servidor → MySQL | `mysql2`, amb un pool de connexions | Les dades que s'han de guardar: usuaris, fitxes, partides | [`model-er.md`](model-er.md) (JOR-02) |

Els noms dels esdeveniments de Socket.IO són a [`shared/eventos.js`](../shared/eventos.js). El client en té una còpia a `client/src/services/eventos.js`, perquè Vite no carrega CommonJS: si en canvia un, s'han de canviar tots dos.

## Dins del client

```mermaid
flowchart TB
  vistes["Vistes (Vue Router)<br/>Entrada · Lobby · Casino · Resum"]
  stores["Stores de Pinia<br/>sesion · jugadores · llamada"]
  socket["services/socket.js<br/>l'únic que parla amb Socket.IO"]
  api["services/api.js<br/>l'únic que fa fetch"]
  canvas["PhaserCanvas.vue<br/>crea i destrueix el joc"]
  phaser["Phaser · CasinoScene<br/>mapa, avatar i col·lisions"]
  bus["services/eventBus.js"]
  video["composables/useSalaVideo.js<br/>connexions WebRTC"]

  vistes --> stores
  vistes -- "accions: entrar, canviar d'estat" --> socket
  socket -- "esdeveniments del servidor" --> stores
  vistes --> api
  vistes --> canvas
  canvas --> phaser
  vistes <--> bus
  bus <--> phaser
  vistes --> video
  video -- "senyalització" --> socket
```

- **Les vistes no parlen mai directament amb el servidor:** ho fan a través de `socket.js` (Socket.IO) i `api.js` (HTTP). Les dades que arriben es guarden als stores, i les vistes només llegeixen dels stores.
- **Vue i Phaser no s'importen l'un a l'altre:** es comuniquen pel bus. Vue s'encarrega de les pantalles i Phaser, del mapa.

## Dins del servidor

| Fitxer | Què fa |
|---|---|
| [`server/server.js`](../server/server.js) | El punt d'entrada: Express i Socket.IO al mateix port (3000), amb CORS per a `CLIENT_ORIGIN`. És el que arranquen els Dockerfiles |
| [`server/routes/health.js`](../server/routes/health.js) | `/api/health`, que fa servir el healthcheck de producció |
| [`server/routes/auth.js`](../server/routes/auth.js) | Registre, inici de sessió i usuari actual (MIG-07) |
| [`server/config/auth.js`](../server/config/auth.js) | Contrasenyes amb bcrypt, tokens JWT i el *middleware* `requereixSessio` per a les rutes que necessiten sessió |
| [`server/sockets/index.js`](../server/sockets/index.js) | Primer comprova el token de cada connexió (`autenticacio.js`) i després hi enganxa els mòduls: jugadors, moviment, senyalització del vídeo, xat i escurabutxaques |
| [`server/sockets/jugadores.js`](../server/sockets/jugadores.js) | L'estat de la sala en memòria: entrar, estats (lobby i casino), zones i desconnexió |
| [`server/sockets/saldo.js`](../server/sockets/saldo.js) | El saldo de fitxes de cada compte, a la BD |
| [`shared/`](../shared) | Constants que comparteixen el client i el servidor: esdeveniments i zones del mapa |
| [`db/`](../db) | La capa d'accés a MySQL, amb consultes parametritzades |

- **L'estat de la sala és en memòria**, no a la BD: qui hi ha, on és i en quin estat. És el que canvia molts cops per segon. Si el servidor es reinicia, es perd, i els jugadors han de tornar a entrar.
- **A la BD només hi va el que s'ha de conservar:** usuaris, fitxes, partides i estadístiques.
- Cada part nova del servidor (moviment, xat, autenticació…) va en un mòdul propi dins de `server/sockets/` o `server/routes/`.

## Del codi a producció

```mermaid
flowchart LR
  feat["Branca feature/..."]
  dev["dev<br/>es prova en local"]
  main["main"]
  gha["GitHub Actions · Desplegar<br/>1. tag i release<br/>2. SSH al servidor"]
  script["deploy/desplegar.sh<br/>baixa main i aixeca<br/>els contenidors"]
  prod["Producció"]

  feat -- "PR, CI i revisió" --> dev
  dev -- "PR amb la versió al títol" --> main
  main -- "CI en verd" --> gha
  gha --> script
  script --> prod
```

- **La CI** passa a cada PR cap a `dev` i `main`: lint i build del client, sintaxi i lint del servidor, i aixeca els contenidors de producció per comprovar que arrenquen. Vegeu [CONTRIBUTING](../CONTRIBUTING.md).
- **El desplegament és automàtic:** quan la CI de `main` passa, GitHub Actions posa el tag, crea la release i executa l'script de desplegament al servidor. Vegeu [desplegament](desplegament.md#desplegament-automàtic-hug-10).

## Decisions i per què

| Decisió | Per què |
|---|---|
| Nginx fora de Docker, al servidor | Ja hi era amb el certificat de Let's Encrypt (HUG-04). Així els contenidors no han de gestionar l'HTTPS i Certbot renova el certificat sol |
| Sense entorn de proves al servidor | Decisió de l'equip del 30/11: `dev` es prova en local i al servidor només hi ha `main` |
| Estat de la sala en memòria i dades persistents a MySQL | Les posicions canvien molts cops per segon: guardar-les a la BD seria lent i no cal conservar-les |
| Vídeo en malla, sense servidor de vídeo | A una taula hi ha com a molt 6 persones (la capacitat de la zona). Amb tan poca gent, cada navegador pot enviar el vídeo a tots els altres, i el servidor no ha de processar vídeo |
| TURN propi (coturn) | Sense TURN, des de xarxes amb tallafocs (l'institut, les dades del mòbil) el vídeo no es connecta. Les credencials són temporals, perquè ningú de fora el pugui fer servir |
