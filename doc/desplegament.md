# Desplegament

> **Estat (30/11):** tenim servidor, el tallafocs està actiu i l'HTTPS funciona a **https://g2.daw.inspedralbes.cat**. Els fitxers de producció estan fets i provats en local (HUG-05). De moment hi ha una pàgina provisional: l'aplicació s'hi desplega amb HUG-06.

## Entorns

| Entorn | Branca | On | Per a què |
|---|---|---|---|
| Local | La teva i `dev` | `docker compose up` a l'ordinador ([README](../README.md#desenvolupament-en-local-docker)) | Desenvolupar. A `dev` s'hi ajunta la feina de tothom i es prova en local |
| Producció | `main` | https://g2.daw.inspedralbes.cat | La versió que s'avalua. Cada versió de `main` té tag |

Al servidor no hi ha entorn de proves: només s'hi desplega `main`. El camí és sempre el mateix: les branques de cadascú es fusionen a `dev`, `dev` es prova en local i, quan funciona, es fusiona a `main` i es desplega.

## Servidor

| | |
|---|---|
| Domini | `g2.daw.inspedralbes.cat` |
| IP | `46.62.139.77` |
| Màquina | `daw-tr1-grup-2`, un VPS de Hetzner |
| Sistema | Ubuntu 24.04 LTS |
| Recursos | 2 vCPU, 3,7 GB de RAM i 38 GB de disc |
| Docker | Docker 27.5 i Docker Compose v2.32 |
| Accés | SSH com a `root`. De moment només hi entra en Hugo |
| Accessible des de fora | Sí, té IP pública |

| Requisit | Estat |
|---|---|
| Accés SSH | Fet |
| Docker i Docker Compose v2 | Fet |
| Ports **80 i 443 TCP** | Oberts (comprovat el 30/11) |
| Ports del TURN: **3478 TCP/UDP**, **5349 TCP** i **UDP 49160–49200** | Oberts al tallafocs. Falta comprovar que arriben des de fora quan hi hagi coturn (HUG-07) |
| Domini que apunti al servidor | Fet |

## HTTPS

Nginx està instal·lat directament al servidor, fora de Docker, i fa de porta d'entrada: té el certificat i, quan hi hagi l'aplicació, repartirà les peticions als contenidors. El certificat és de Let's Encrypt i el gestiona Certbot.

| | |
|---|---|
| Certificat | Let's Encrypt, per a `g2.daw.inspedralbes.cat`. Caduca el 28/02/2027 |
| Renovació | Automàtica amb `certbot.timer`: ho mira dues vegades al dia i renova quan falten 30 dies |
| HTTP | Redirigeix a HTTPS (301) |
| TLS | Versions 1.2 i 1.3 |
| Configuració de Nginx | `/etc/nginx/sites-available/casinoplaza` |
| Pàgina provisional | `/var/www/casinoplaza/index.html` |

**Com es va fer**, per si s'ha de refer:

```bash
apt update
apt install -y nginx certbot python3-certbot-nginx

# Pàgina provisional a /var/www/casinoplaza/index.html i el lloc a
# /etc/nginx/sites-available/casinoplaza (port 80, server_name g2.daw.inspedralbes.cat,
# root /var/www/casinoplaza). Tots dos fitxers es van escriure amb nano.
ln -s /etc/nginx/sites-available/casinoplaza /etc/nginx/sites-enabled/
rm /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# Certificat: Certbot afegeix el 443 al lloc i la redirecció de HTTP a HTTPS
certbot --nginx -d g2.daw.inspedralbes.cat --agree-tos --register-unsafely-without-email --redirect
```

Per comprovar que tot està bé: `nginx -t`, `certbot certificates`, `systemctl list-timers certbot.timer` i `certbot renew --dry-run`.

## Tallafocs

`ufw` està actiu des del 30/11, també per a IPv6. Bloqueja tot el que entra, excepte:

| Port | Per a què |
|---|---|
| 22 TCP | SSH |
| 80 i 443 TCP | Nginx (web) |
| 3478 TCP i UDP | TURN (coturn, HUG-07) |
| 5349 TCP | TURN per TLS |
| 49160–49200 UDP | Ports de relay del TURN |

També hi ha fail2ban, que bloqueja les IP que fallen massa vegades en entrar per SSH.

**Compte amb Docker:** els ports que publica un contenidor es salten `ufw`. Al Compose de producció, els ports van sempre amb `127.0.0.1:` al davant (p. ex. `127.0.0.1:3000:3000`), perquè només s'hi pugui arribar a través de Nginx. L'única excepció és coturn, que sí que ha de ser accessible des de fora.

**Com es va fer:**

```bash
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw allow 3478
ufw allow 5349/tcp
ufw allow 49160:49200/udp
ufw enable
```

Per comprovar-ho: `ufw status verbose`.

## Com hi arribarà l'aplicació

Quan l'aplicació estigui desplegada, el lloc de Nginx deixa de servir la pàgina provisional i passa a fer de proxy cap als contenidors, amb la configuració de [`deploy/nginx/casinoplaza.conf`](../deploy/nginx/casinoplaza.conf). El certificat no s'ha de tocar.

| Ruta | Va a |
|---|---|
| `/` | Contenidor del client (el build de Vue), a `127.0.0.1:8080` |
| `/socket.io/` | Contenidor del servidor, a `127.0.0.1:3000`, amb WebSocket |
| `/api/` i `/uploads/` | Contenidor del servidor, a `127.0.0.1:3000` |

Els contenidors publiquen els ports només a `127.0.0.1`, així que des de fora només s'hi pot entrar per Nginx.

## Fitxers de producció (HUG-05)

| Fitxer | Què és |
|---|---|
| [`docker-compose.prod.yml`](../docker-compose.prod.yml) | Servidor, client i MySQL. Ports només a `127.0.0.1`, reinici automàtic (`restart: unless-stopped`), healthchecks i volums per a la BD i les fotos |
| [`docker/server.prod.Dockerfile`](../docker/server.prod.Dockerfile) | Servidor amb només les dependències de producció. Corre amb l'usuari `node`, no com a root, i només pot escriure a `uploads/` |
| [`docker/client.prod.Dockerfile`](../docker/client.prod.Dockerfile) | Client en dues etapes: Vite compila i Nginx serveix `dist/` |
| [`client/nginx.conf`](../client/nginx.conf) | Nginx de dins del client: qualsevol ruta de Vue torna `index.html`, el JS i el CSS amb hash es guarden a la caché del navegador, i un fitxer de `/assets/` que no existeix dona 404 |
| [`deploy/nginx/casinoplaza.conf`](../deploy/nginx/casinoplaza.conf) | Nginx del servidor: HTTPS i proxy cap als contenidors |
| [`.env.prod.example`](../.env.prod.example) | Variables de producció. Al servidor es copia a `.env` i s'hi posen contrasenyes noves |

La CI valida `docker-compose.prod.yml` i compila les dues imatges a cada PR, així que un Dockerfile trencat es veu abans d'arribar al servidor.

Per a l'equip:

- **`PUBLIC_URL`** (al `.env`) és l'adreça pública. El client la rep en compilar (`VITE_SERVER_URL`) i el servidor, com a `CLIENT_ORIGIN`. Si canvia, s'ha de tornar a compilar el client (`--build`).
- **Fotos de perfil (JOR-06):** el servidor les ha de desar a `uploads/`, a l'arrel del projecte, i servir-les a `/uploads/`. És un volum, així que es conserven entre desplegaments.
- **Healthcheck del servidor:** de moment comprova que Socket.IO contesti. Quan hi hagi `/api/health` (MIG-01), es canvia per aquesta ruta.

## Com es desplega

**Per publicar una versió** (en Hugo, com a release manager):

1. PR de `dev` a `main`, quan `dev` ja s'ha provat en local. Ha de tenir l'aprovació i la CI en verd.
2. Es fusiona amb **«Create a merge commit»**, no amb «Squash and merge». Si es fa squash, `main` i `dev` deixen de tenir el mateix historial i la PR següent de `dev` a `main` surt plena de conflictes.
3. Es posa el tag de la versió:

```bash
git switch main && git pull
git tag v0.2.0
git push origin v0.2.0
```

4. Es desplega al servidor (a sota).

**El primer cop al servidor.** El repositori és privat, així que el `git clone` demana usuari i contrasenya: l'usuari és el de GitHub i la contrasenya, un *token* (GitHub → Settings → Developer settings → Personal access tokens, amb permís de només lectura sobre el repositori). La contrasenya del compte no serveix.

```bash
git config --global credential.helper store   # perquè el git pull no torni a demanar el token
cd /opt
git clone https://github.com/inspedralbes/tr1-daw-equip2.git casinoplaza
cd casinoplaza
git switch main                         # la branca per defecte del repositori és dev
cp .env.prod.example .env && nano .env  # contrasenyes noves: openssl rand -base64 24
chmod 600 .env
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps    # tots han de sortir «healthy»
```

I es canvia el Nginx del servidor perquè faci de proxy:

```bash
cp /etc/nginx/sites-available/casinoplaza /root/casinoplaza.bak
cp deploy/nginx/casinoplaza.conf /etc/nginx/sites-available/casinoplaza
nginx -t && systemctl reload nginx
```

Si `nginx -t` falla, es torna a la versió d'abans amb `cp /root/casinoplaza.bak /etc/nginx/sites-available/casinoplaza`.

**Per actualitzar**, quan hi ha una versió nova a `main`:

```bash
cd /opt/casinoplaza
git pull
docker compose -f docker-compose.prod.yml up -d --build
docker image prune -f                   # esborra les imatges velles
```

## Pròxims passos (sprint 2)

| Història | Què |
|---|---|
| HUG-06 | Primera versió a `main` (abans cal fusionar-hi `dev`), primer desplegament, canviar el Nginx del servidor i comprovar que la càmera s'obre des d'un altre ordinador |
| HUG-07 | coturn al Docker Compose, amb el certificat de Let's Encrypt per al port 5349 (les credencials temporals les fa en Ricardo, RIC-13). Comprovar que els ports del TURN arriben des de fora |
| HUG-08 | Producció des de `main`: `restart: unless-stopped`, healthchecks, volums persistents (MySQL i imatges pujades) i còpia de seguretat de la BD |
| HUG-09 | Capçaleres de seguretat a Nginx (HSTS, CSP…), límit de mida de les pujades i cap secret al repositori |
