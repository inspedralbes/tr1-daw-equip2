# CasinoPlaza

[![CI](https://github.com/inspedralbes/tr1-daw-equip2/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/inspedralbes/tr1-daw-equip2/actions/workflows/ci.yml)

Casino social en 2D. Cada jugador mou el seu avatar pel casino, s'asseu a les taules i parla per vídeo amb els qui hi juguen. És el projecte «Pixel Plaza» de DAW-Servidor: Vue 3 + Pinia, Phaser, Node.js + Socket.IO, WebRTC, MySQL i Docker.

> **Estat (09/12): v0.3.0 a producció**, a **https://g2.daw.inspedralbes.cat**. Sprint 3: el codi es congela el dijous 10 i la demo és el divendres 11. Vegeu [què funciona](#què-funciona).

> **Fitxes fictícies.** CasinoPlaza no fa servir diners reals. Les fitxes no es compren ni es bescanvien, i totes les apostes són amb fitxes virtuals sense cap valor.

## Fitxa del projecte

| | |
|---|---|
| **Projecte** | CasinoPlaza |
| **Integrants** | Hugo, Miguel, Jose Andres, Ricardo i Jordi |
| **Descripció** | Casino social en 2D amb fitxes fictícies: cada jugador mou el seu avatar, s'asseu a una taula i hi parla per vídeo amb els altres jugadors mentre juguen |
| **Gestor de tasques** | [Taiga](https://tree.taiga.io/project/a25jormenlaz-debug-daw1pj12/) |
| **Prototip gràfic** | Pendent: `doc/ux.md`, amb el flux d'usuari i els esbossos (Jose Andres i Ricardo) |
| **URL de producció** | https://g2.daw.inspedralbes.cat (HTTPS). Cada versió de `main` es desplega sola |
| **Estat** | v0.3.0 a producció (sprint 3). [Què funciona i què falta](#què-funciona) |
| **Documentació** | [doc/](doc/README.md) i la [pàgina del pla](https://claude.ai/artifact/Swdd6GCMXW8extgTDgz8VX) |

## Què funciona

A la v0.3.0, a producció:

- **Comptes:** registre i inici de sessió amb contrasenya xifrada (bcrypt) i token (JWT). La sessió es recupera en tornar a obrir la pàgina. Foto de perfil.
- **Entrada i lobby:** avatar i color, previsualització de la càmera i del micròfon, i la llista de jugadors en temps real.
- **El casino:** el mapa amb el propi avatar i els dels altres movent-se, zones amb l'ocupació en temps real i el panell de presència.
- **Videotrucada:** en entrar a la zona d'una taula, la trucada comença sola amb els qui hi són (fins a 6), amb el panell de vídeo i els botons de micro i càmera.
- **Xat:** general (tot el casino) i de taula (només la teva zona).
- **Escurabutxaques:** t'hi acostes, prems E i tires. El resultat el decideix el servidor i el saldo es desa al teu compte.
- **Ruleta i blackjack:** la ruleta per rondes compartides a cada taula i el blackjack contra el crupier. Tot ho decideix el servidor.
- **Desplegament:** HTTPS, servidor TURN propi (la videotrucada el fa servir quan la connexió directa no és possible) i desplegament automàtic des de `main`.

Encara no hi és: la trucada per proximitat al bar, el resum i el rànquing, els sons i la reconnexió.

## Visió

**Per què un mapa i vídeo?** En un casino, la gràcia és seure a una taula amb altres persones. Al mapa veus quines taules hi ha i qui hi seu, i tries on vols anar. Quan t'hi asseus, la videotrucada és la conversa de la taula: jugueu i parleu alhora.

| Zona | Què s'hi fa | Comunicació |
|---|---|---|
| Recepció i caixa | Punt d'entrada. Un cop al dia es recullen fitxes a la caixa | Xat general |
| Bar | Zona social per conèixer gent | Trucada de proximitat |
| Taula de ruleta | Ruleta multijugador per rondes | Trucada de taula (fins a 6) |
| Taula de blackjack | Per seure i parlar (el joc de cartes queda fora de l'abast) | Trucada de taula (fins a 6) |
| Escurabutxaques | Minijoc individual: t'hi acostes i prems E | — |
| Sala VIP *(stretch)* | Sala privada amb codi i un crupier que modera | Trucada privada |

| Sprint | Pla | Versió |
|---|---|---|
| **S1 · Obrim portes** (23–27 nov) | `docker compose up` aixeca tot en local. S'entra amb nom i avatar, hi ha un lobby en temps real, i el propi avatar i els dels altres es mouen pel mapa | v0.1.0 |
| **S2 · Seu a la taula** (30 nov–4 des) | Registre i login, previsualització de la càmera, videotrucada en seure a una taula, presència, xat, escurabutxaques, foto de perfil. Producció amb HTTPS i TURN | v0.2.x i v0.3.0 |
| **S3 · Fem joc** (7–11 des) | Ruleta multijugador, trucada al bar, reconnexió, resum i rànquing, sons. Producció i demo | v1.0.0 |

**Stretch goal:** Sala VIP privada amb un crupier que pot silenciar i expulsar participants.

## Arquitectura

```mermaid
flowchart LR
  nav["Navegador<br/>Vue + Phaser"]

  subgraph servidor["Servidor g2 · Docker Compose"]
    nginx["Nginx<br/>HTTPS"]
    client["client<br/>build de Vue"]
    server["server<br/>Node + Socket.IO"]
    db[("MySQL")]
    coturn["coturn<br/>TURN"]
  end

  nav -- "HTTPS" --> nginx
  nginx -- "/" --> client
  nginx -- "/api/ · /socket.io/ · /uploads/" --> server
  server --> db
  nav -. "vídeo (WebRTC)" .-> coturn
```

El navegador només parla amb Nginx (HTTPS al port 443), que reparteix les peticions entre el client i el servidor. El vídeo va directe entre navegadors i, si no hi ha connexió directa, passa pel TURN. El detall, l'entorn local i el perquè de cada decisió són a [doc/arquitectura.md](doc/arquitectura.md).

## Equip

| Persona | Rol | Les seves històries |
|---|---|---|
| Hugo | DevOps / desplegament · release manager · suport a l'equip | [les seves històries](https://claude.ai/artifact/Swdd6GCMXW8extgTDgz8VX#hugo) |
| Miguel | Backend Socket.IO + lògica de joc · owner del protocol | [les seves històries](https://claude.ai/artifact/Swdd6GCMXW8extgTDgz8VX#miguel) |
| Jose Andres | Frontend Vue + Pinia · owner d'UX | [les seves històries](https://claude.ai/artifact/Swdd6GCMXW8extgTDgz8VX#jose-andres) |
| Ricardo | Espai 2D (Phaser + Tiled) + credencials TURN (backend) | [les seves històries](https://claude.ai/artifact/Swdd6GCMXW8extgTDgz8VX#ricardo) |
| Jordi | WebRTC + base de dades + imatges | [les seves històries](https://claude.ai/artifact/Swdd6GCMXW8extgTDgz8VX#jordi) |

Cada persona hi dedica 15 h per setmana (45 h en total), de les quals 33 h són de desenvolupament. Perquè tothom toqui més d'una part del projecte, al sprint 2 en Hugo també va fer el servidor del xat, del login i de l'escurabutxaques (MIG-06, MIG-07 i MIG-08), planificats per a en Miguel.

## Desenvolupament en local (Docker)

**Cal:** Git i Docker Desktop. Per executar les [proves](#proves) des de l'ordinador, també Node.js 22 o posterior.

```bash
git clone https://github.com/inspedralbes/tr1-daw-equip2.git
cd tr1-daw-equip2
cp .env.example .env      # només el primer cop (PowerShell: Copy-Item .env.example .env)
docker compose up         # aixeca el servidor, el client, MySQL i Adminer
```

Obre http://localhost:5173. Pots registrar-te o entrar amb un dels usuaris de prova: `anna`, `biel`, `clara`, `dani` o `eva`, tots amb la contrasenya `Prova1234`.

| Servei | Adreça | Què és |
|---|---|---|
| Client | http://localhost:5173 | Vue 3 + Vite, amb recàrrega en calent |
| Servidor | http://localhost:3000 | Node.js + Express + Socket.IO. Es reinicia sol quan canvia el codi |
| MySQL | `localhost:3307` des de l'ordinador · `db:3306` entre contenidors | Base de dades. El primer cop s'hi creen les taules i les dades de prova (`docker/mysql/init/`) |
| Adminer | http://localhost:8080 | Per mirar la base de dades (servidor `db`, usuari i contrasenya del `.env`) |

- **El codi no es copia a les imatges:** es munta des de l'ordinador, i en desar un fitxer el client i el servidor es recarreguen sols.
- **Les dependències s'instal·len soles** en arrencar, amb les versions del `package-lock.json`. Si algú n'afegeix una: `docker compose restart server` o `docker compose restart client`.
- **Si canvia un Dockerfile:** `docker compose up --build`.
- **Per començar de zero**, esborrant també la base de dades: `docker compose down -v` i `docker compose up`. Cal fer-ho si la BD és anterior a l'esquema actual: per exemple, si en registrar-te surt «Error del servidor».
- **Si un port ja està ocupat** (p. ex. pel MySQL de XAMPP), canvia'l al `.env`.

## Variables d'entorn

Els secrets i els ports van al fitxer `.env`, que **no es puja mai al repositori**. Cada entorn en té una plantilla: [`.env.example`](.env.example) en local i [`.env.prod.example`](.env.prod.example) a producció. Els secrets s'escriuen només amb lletres i números: `openssl rand -hex 32`.

| Variable | Local | Producció | Per a què |
|---|---|---|---|
| `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD` | Sí | Sí | La base de dades. El servidor les rep com a `DB_NAME`, `DB_USER` i `DB_PASSWORD` |
| `JWT_SECRET` | Opcional: si no hi és, se'n fa servir un de fix | **Obligatòria** | Signar els tokens del login. Sense, el servidor no arrenca |
| `TURN_SECRET` | — | **Obligatòria** | El secret compartit amb coturn per a les credencials temporals del TURN |
| `PUBLIC_URL` | — | **Obligatòria** | L'adreça pública. El client la rep en compilar i el servidor, com a `CLIENT_ORIGIN` (CORS) |
| `TURN_HOST` | — | Opcional (`g2.daw.inspedralbes.cat`) | El nom del servidor TURN a les credencials |
| `SERVER_PORT`, `CLIENT_PORT` | `3000` i `5173` | `3000` i `8080` | Els ports de l'ordinador o del servidor |
| `DB_PORT`, `ADMINER_PORT` | `3307` i `8080` | — | Els ports de MySQL i d'Adminer a l'ordinador |
| `PORT`, `CLIENT_ORIGIN` | Només fora de Docker (`npm run dev`) | — | Dins de Docker ja els posa el compose |

Els contenidors en reben més, que posa el compose: el servidor, `DB_HOST` i `DB_PORT`, i el client, `VITE_SERVER_URL`. A producció, si falta una variable obligatòria, el desplegament s'atura amb «Falta … al .env» i els contenidors que ja funcionaven continuen en marxa.

## Proves

**A cada pull request**, la [CI](.github/workflows/ci.yml) fa tres feines:

| Feina | Què comprova |
|---|---|
| `client` | oxlint, ESLint i el build de Vite |
| `servidor` | La sintaxi de tots els `.js` i ESLint |
| `docker-compose` | Que els dos compose són vàlids, i aixeca els contenidors de producció per comprovar que arrenquen (`/api/health`) |

**Proves del servidor de veritat**, amb `docker compose up` en marxa. El primer cop, `npm ci` a l'arrel i a `client/`:

```bash
cd client
node test-auth.mjs              # registre, login, tokens i Socket.IO amb sessió
node test-chat.mjs              # xat general i de taula, validació i límit de missatges
node test-escurabutxaques.mjs   # regles del joc, tirades, saldo desat a la BD
node test-socket.mjs            # entrar, llista de jugadors i desconnexió
node test-estado.mjs            # entrar al casino i tornar al lobby
```

Cada prova crea els seus comptes. Les tres primeres diuen `OK` o `ERROR` a cada comprovació i acaben amb `TOT CORRECTE` o amb el nombre d'errors. Les dues últimes escriuen `Correcto` a cada pas que passa.

## Desplegament

Al servidor de producció només hi ha `main`, i cada versió es desplega sola:

1. Les branques de cadascú es fusionen a `dev` per *pull request*, amb la CI en verd ([CONTRIBUTING.md](CONTRIBUTING.md)).
2. Quan `dev` funciona en local, es fa una PR de `dev` a `main` amb **la versió al títol** (p. ex. `v0.3.0`) i es fusiona amb **«Create a merge commit»**.
3. GitHub Actions posa el tag, crea la *release* i entra al servidor per desplegar-la: baixa `main`, reconstrueix les imatges i espera que tots els contenidors estiguin en marxa.

Si una versió necessita una variable nova al `.env`, s'ha de posar al servidor **abans** de fusionar a `main`. Tot el detall (el servidor, l'HTTPS, el tallafocs, el TURN, la base de dades i com fer-ho a mà) és a [doc/desplegament.md](doc/desplegament.md).

## Documents

| Document | Contingut |
|---|---|
| [doc/README.md](doc/README.md) | Índex de la documentació: què hi ha fet i què falta, i qui ho fa |
| [doc/arquitectura.md](doc/arquitectura.md) | Les peces del sistema, com es parlen i per què, en local i a producció |
| [doc/api.md](doc/api.md) | Les rutes HTTP del servidor: salut, login i fotos de perfil. Les credencials del TURN són al protocol |
| [shared/protocol-v1.md](shared/protocol-v1.md) | Els esdeveniments de Socket.IO: jugadors, moviment, zones, xat i escurabutxaques |
| [doc/protocol-webrtc.md](doc/protocol-webrtc.md) | La senyalització de la videotrucada |
| [doc/bus-esdeveniments.md](doc/bus-esdeveniments.md) | Com es comuniquen Vue i Phaser |
| [client/public/assets/sprites/personatges/CREDITS.md](client/public/assets/sprites/personatges/CREDITS.md) | Crèdits i llicències dels personatges (art LPC) |
| [client/public/assets/tilesets/CREDITS.md](client/public/assets/tilesets/README.md) | Crèdits del mapa i del tileset del casino |
| [client/public/assets/sounds/CREDITS.md](client/public/assets/sounds/README.md) | Crèdits i llicències dels efectes de so |
| [doc/model-er.md](doc/model-er.md) | El model de la base de dades |
| [doc/desplegament.md](doc/desplegament.md) | El servidor, l'HTTPS, el tallafocs, el TURN i com es desplega |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Com treballem: branques (GitFlow), commits, pull requests i revisors |
| [doc/pla-execucio.md](doc/pla-execucio.md) | Pla d'execució: hores, qui fa què, calendari, kick-off, riscos, Definition of Done i rúbrica |
| [doc/backlog.md](doc/backlog.md) | Product Backlog prioritzat per sprint |
| [doc/ux.md](doc/ux.md) | Disseny del mapa i distribució de les zones |

## Entregables del kick-off

| Entregable | On | Responsable |
|---|---|---|
| Visió: nom, temàtica, 3 MVP i stretch goal | Aquest README ([Visió](#visió)) | Tot l'equip (modera Jose Andres) |
| Diagrama del sistema amb Docker | [doc/arquitectura.md](doc/arquitectura.md) | Hugo |
| Protocol de Socket.IO v1 | [shared/protocol-v1.md](shared/protocol-v1.md) | Miguel |
| Senyalització WebRTC | [doc/protocol-webrtc.md](doc/protocol-webrtc.md) | Jordi |
| Integració Vue ↔ Phaser | [doc/bus-esdeveniments.md](doc/bus-esdeveniments.md) | Ricardo |
| Product Backlog prioritzat | [doc/backlog.md](doc/backlog.md) i Taiga | Hugo |
| Esbós del mapa i de les zones | [doc/ux.md](doc/ux.md) | Ricardo |
| Flux d'usuari i esbossos de les pantalles | [doc/ux.md](doc/ux.md) | Jose Andres i Ricardo |