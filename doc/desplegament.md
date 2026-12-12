# Desplegament

> **Estat (01/12):** l'última versió de `main` està desplegada a **https://g2.daw.inspedralbes.cat**, amb HTTPS i el tallafocs actiu. Quan es fusiona `dev` a `main`, GitHub Actions posa el tag de la versió i la desplega sol (HUG-10).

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
| Ports del TURN: **3478 TCP/UDP**, **5349 TCP** i **UDP 49160–49200** | Oberts i comprovats des de fora el 02/12, amb la [prova del TURN](#provar-lo-des-duna-altra-xarxa) |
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

**Compte amb Docker:** els ports que publica un contenidor es salten `ufw`. Al Compose de producció, els ports van sempre amb `127.0.0.1:` al davant (p. ex. `127.0.0.1:3000:3000`), perquè només s'hi pugui arribar a través de Nginx. coturn no publica ports: fa servir la xarxa del servidor (`network_mode: host`), així que `ufw` sí que se li aplica.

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
| [`deploy/copia-bd.sh`](../deploy/copia-bd.sh) i [`deploy/restaurar-bd.sh`](../deploy/restaurar-bd.sh) | Còpia de seguretat de la BD i de les fotos, i comprovar-la o restaurar-la ([Còpies de seguretat](#còpies-de-seguretat)) |

La CI valida `docker-compose.prod.yml`, compila les dues imatges i aixeca els contenidors a cada PR: tots han de sortir `healthy` i `/api/health` ha de contestar. També fa una còpia de la BD i la restaura en un MySQL a part. Així un Dockerfile trencat es veu abans d'arribar al servidor.

Per a l'equip:

- **`PUBLIC_URL`** (al `.env`) és l'adreça pública. El client la rep en compilar (`VITE_SERVER_URL`) i el servidor, com a `CLIENT_ORIGIN`. Si canvia, s'ha de tornar a compilar el client (`--build`).
- **Fotos de perfil (JOR-06):** el servidor les ha de desar a `uploads/`, a l'arrel del projecte, i servir-les a `/uploads/`. És un volum, així que es conserven entre desplegaments.
- **Fitxer d'entrada del servidor:** `server/server.js`. Si canvia de lloc, s'ha de canviar als dos Dockerfiles del servidor (`server.dev.Dockerfile` i `server.prod.Dockerfile`): si no, el contenidor no arrenca.
- **Healthcheck del servidor:** comprova que `/api/health` (MIG-01) contesti.

## Com es desplega

**Per publicar una versió** (en Hugo, com a release manager):

1. PR de `dev` a `main`, quan `dev` ja s'ha provat en local. Ha de tenir l'aprovació i la CI en verd. **El títol de la PR porta la versió**, p. ex. «Versió v0.2.0».
2. Es fusiona amb **«Create a merge commit»**, no amb «Squash and merge». Si es fa squash, `main` i `dev` deixen de tenir el mateix historial i la PR següent de `dev` a `main` surt plena de conflictes.
3. GitHub Actions posa el tag, crea la *release* i ho desplega sol quan la CI de `main` passa (vegeu [Desplegament automàtic](#desplegament-automàtic-hug-10)). No cal fer res a mà.

**Secrets al `.env` del servidor.** Si una versió necessita una variable nova al `.env`, s'ha d'afegir al servidor **abans** de fusionar a `main`. Si no hi és, el desplegament falla amb «Falta … al .env» i els contenidors que ja funcionaven continuen en marxa. Només lletres i números (`openssl rand -hex 32`):

| Variable | Des de | Per a què |
|---|---|---|
| `TURN_SECRET` | v0.2.1 (HUG-07) | Credencials temporals del TURN |
| `JWT_SECRET` | La primera versió amb el login (MIG-07) | Signar els tokens del login. Si canvia, tothom ha de tornar a iniciar sessió |

```bash
cd /opt/casinoplaza
grep -c '^JWT_SECRET=' .env || echo "JWT_SECRET=$(openssl rand -hex 32)" >> .env
```

**El primer cop al servidor** (fet el 30/11, a `/opt/casinoplaza`). El repositori ara és públic, així que el `git clone` funciona sense credencials. Si tornés a ser privat, caldria un *token* de GitHub amb permís de només lectura.

```bash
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

**Per actualitzar a mà**, si cal (normalment ho fa GitHub Actions):

```bash
/opt/casinoplaza/deploy/desplegar.sh
```

L'script baixa l'última versió de `main`, fa una còpia de la BD, aixeca els contenidors i espera que tots estiguin `healthy`, esborra les imatges velles, actualitza el cron de les còpies i Nginx si n'ha canviat la configuració, i apunta el desplegament al registre.

## Desplegament automàtic (HUG-10)

Quan es fusiona `dev` a `main`, la CI s'executa a `main`. Si passa, el workflow [`desplegar.yml`](../.github/workflows/desplegar.yml) fa dues coses:

1. **Posa el tag i crea la *release*** a GitHub, amb la llista de les PR que hi ha entrat des de la versió anterior. La versió surt del títol de la PR de `dev` a `main` (p. ex. «Versió v0.2.0»). Si el títol no en porta, o la versió ja existeix, puja l'últim número del tag anterior (`v0.1.1` → `v0.1.2`). Si el commit ja té tag, no fa res.
2. **Desplega:** entra al servidor per SSH i executa [`deploy/desplegar.sh`](../deploy/desplegar.sh). Com que el tag ja hi és, el registre del servidor apunta la versió amb el seu nom. Si el tag falla, es desplega igualment.

També es pot llançar a mà: **Actions → Desplegar → Run workflow**. Fa el mateix amb l'últim commit de `main`, i si ja té tag només el torna a desplegar.

- **Seguretat:** GitHub fa servir una clau SSH pròpia, que al servidor està limitada amb `restrict,command=…`. Amb aquesta clau només es pot executar l'script de desplegament: ni obrir una terminal ni fer res més. Si algú la robés, l'únic que podria fer és tornar a desplegar `main`.
- **Servidor de confiança:** la clau pública del servidor està fixada al workflow. Si algun dia no coincideix, la connexió s'atura.
- **Registre:** cada desplegament queda apuntat a `/var/log/casinoplaza-desplegaments.log` (data, tag, commit i qui l'ha llançat), i també es veu a la pestanya **Actions** de GitHub.
- **Si falla** (per exemple, un contenidor que no arriba a `healthy`), el workflow surt en vermell i els contenidors que ja funcionaven continuen en marxa.

**Configuració, un sol cop**, al servidor:

```bash
# clau nova només per a github actions
ssh-keygen -t ed25519 -f /root/github-deploy -N "" -C "github-actions g2"

# s'autoritza, però només per executar l'script de desplegament
echo "restrict,command=\"/opt/casinoplaza/deploy/desplegar.sh\" $(cat /root/github-deploy.pub)" >> /root/.ssh/authorized_keys

# la part privada va al secret DEPLOY_SSH_KEY del repositori (Settings → Secrets and variables → Actions).
# només el pot crear un administrador del repositori
cat /root/github-deploy

# quan ja és a GitHub, s'esborra del servidor
shred -u /root/github-deploy /root/github-deploy.pub
```

El workflow només funciona si `desplegar.yml` és a la branca per defecte (`dev`): GitHub ho exigeix per a l'esdeveniment `workflow_run`.

Per veure els últims desplegaments: `tail /var/log/casinoplaza-desplegaments.log`.

## Base de dades a producció (HUG-08)

- A producció es munten l'esquema i les migracions: [`01-esquema.sql`](../docker/mysql/init/01-esquema.sql) i [`03-mig09-ruleta.sql`](../docker/mysql/init/03-mig09-ruleta.sql). El fitxer `02-dades-prova.sql` és només per a desenvolupament: té usuaris amb una contrasenya coneguda i no ha d'arribar mai al servidor.
- MySQL executa aquests fitxers només el primer cop, quan el volum és buit. Si s'afegeix un altre fitxer d'esquema, s'ha d'afegir també al `docker-compose.prod.yml`, i al servidor s'aplica a mà, perquè la BD ja existeix (vegeu [Aplicar una migració](#aplicar-una-migració-a-producció)).
- Les dades es guarden al volum `casinoplaza-prod_db_data` i es conserven entre desplegaments.

### Crear les taules a producció (un sol cop)

Es va fer l'01/12, amb la v0.2.0: 5 taules i cap usuari. Es deixa apuntat per si mai cal tornar-ho a fer amb la BD buida. S'esborra el volum i MySQL el torna a crear amb les taules:

```bash
cd /opt/casinoplaza

# abans d'esborrar res, comprovar que la bd és buida: ha de sortir 0
docker compose -f docker-compose.prod.yml exec db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = \"$MYSQL_DATABASE\""'

docker compose -f docker-compose.prod.yml rm --stop --force db   # atura i esborra el contenidor de la bd
docker volume rm casinoplaza-prod_db_data                        # només el volum de la bd, el de les fotos no es toca
docker compose -f docker-compose.prod.yml up -d --wait           # mysql crea el volum i executa l'esquema

# han de sortir les 5 taules, i 0 usuaris (sense dades de prova)
docker compose -f docker-compose.prod.yml exec db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" -e "SHOW TABLES; SELECT COUNT(*) FROM usuaris;"'
```

Si la primera comprovació no surt 0, **no s'esborra el volum**: vol dir que ja hi ha dades, i l'esquema s'ha d'aplicar d'una altra manera.

### Aplicar una migració a producció

Quan arriba un fitxer nou (p. ex. `03-mig09-ruleta.sql`), la BD de producció ja existeix i MySQL no l'executa sol. S'aplica a mà just després del desplegament, amb una còpia abans. Les contrasenyes les llegeix el contenidor, no surten per pantalla:

```bash
cd /opt/casinoplaza

# 1. còpia de seguretat de la bd (queda a /var/backups/casinoplaza)
deploy/copia-bd.sh

# 2. mirar si ja està aplicada (cada migració diu quines columnes afegeix)
docker compose -f docker-compose.prod.yml exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" -e "SHOW COLUMNS FROM partides"'

# 3. aplicar-la (només un cop: si es repeteix, MySQL diu que la columna ja existeix)
docker compose -f docker-compose.prod.yml exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' < docker/mysql/init/03-mig09-ruleta.sql
```

| Migració | Aplicada a producció |
|---|---|
| `03-mig09-ruleta.sql` (ruleta per taules, MIG-09) | 09/12, amb la v0.4.0. Còpia d'abans: `/root/copia-abans-mig09-20261209-1847.sql` |

### Còpies de seguretat

Cada nit a les 3:30 (hora del servidor), i també abans de cada desplegament, es fa una còpia de la BD i de les fotos de perfil amb [`deploy/copia-bd.sh`](../deploy/copia-bd.sh):

| | |
|---|---|
| On | `/var/backups/casinoplaza/`. Només les pot llegir root, perquè hi ha els hashos de les contrasenyes |
| Fitxers | `bd-AAAAMMDD-HHMMSS.sql.gz` (el `mysqldump` de la BD) i `fotos-AAAAMMDD-HHMMSS.tar.gz` (la carpeta `uploads/`) |
| Quantes | Les dels últims 7 dies. Les més velles s'esborren soles |
| Quan | Cada nit, amb el cron [`deploy/cron/casinoplaza-copia`](../deploy/cron/casinoplaza-copia), i a cada desplegament abans d'aixecar els contenidors nous |
| Registre | `/var/log/casinoplaza-copies.log` |
| Comprovació | Si el `mysqldump` es talla a mitges, la còpia no es desa i el registre diu `ERROR`. A cada PR, la CI fa una còpia i la restaura en un MySQL a part |

Les còpies són al mateix servidor: protegeixen d'un error (una migració que va malament, un volum esborrat), però no de perdre el servidor sencer. Per guardar-ne una fora, des del teu ordinador: `scp root@g2.daw.inspedralbes.cat:/var/backups/casinoplaza/bd-*.sql.gz .`

**Comprovar una còpia** sense tocar producció. La carrega en un MySQL temporal i diu quantes files té cada taula:

```bash
cd /opt/casinoplaza
deploy/restaurar-bd.sh --prova /var/backups/casinoplaza/bd-20261211-033001.sql.gz
```

**Restaurar-la a producció.** Demana que escriguis `RESTAURAR`, abans fa una còpia de com està ara i atura el servidor Node mentre dura (els jugadors es desconnecten uns segons):

```bash
deploy/restaurar-bd.sh /var/backups/casinoplaza/bd-20261211-033001.sql.gz

# les fotos, si cal, a mà
docker compose -f docker-compose.prod.yml exec -T server tar xzf - -C /app < /var/backups/casinoplaza/fotos-20261211-033001.tar.gz
```

**El primer cop.** El desplegament que porta aquests fitxers a `main` encara fa servir el `desplegar.sh` d'abans, que no instal·la el cron. Per això, el primer cop s'instal·la a mà i es fa la primera còpia:

```bash
cd /opt/casinoplaza
install -m 644 deploy/cron/casinoplaza-copia /etc/cron.d/casinoplaza-copia
systemctl is-active cron     # ha de dir «active»
deploy/copia-bd.sh
deploy/restaurar-bd.sh --prova "$(ls -t /var/backups/casinoplaza/bd-*.sql.gz | head -1)"
```

A partir d'aquí, si el fitxer del cron canvia, `desplegar.sh` el copia sol.

## Servidor TURN (HUG-07)

Quan dos navegadors no es poden connectar directament (el tallafocs de l'institut, les dades del mòbil…), el vídeo passa pel nostre servidor TURN. Si es poden connectar directament, no el fan servir.

| | |
|---|---|
| Programa | coturn 4.19.2, la imatge oficial `coturn/coturn`. És el servei `coturn` del [`docker-compose.prod.yml`](../docker-compose.prod.yml) |
| Configuració | [`deploy/coturn/turnserver.conf`](../deploy/coturn/turnserver.conf) |
| Xarxa | `network_mode: host`: escolta directament als ports del servidor, sense mapar el rang UDP, i `ufw` s'hi aplica |
| Autenticació | Credencials temporals calculades amb el secret `TURN_SECRET` del `.env` (*TURN REST API*). No hi ha usuaris fixos |
| Certificat del 5349 | El de Let's Encrypt, que copia [`deploy/coturn/certificat.sh`](../deploy/coturn/certificat.sh) |

| Port | Per a què |
|---|---|
| 3478 UDP i TCP | STUN i TURN (`stun:` i `turn:`) |
| 5349 TCP | TURN per TLS (`turns:`), per a les xarxes que només deixen sortir connexions xifrades |
| 49160–49200 UDP | Relays: un per usuari i per company de trucada. Com a molt 40 alhora (`total-quota`). Si no n'hi ha prou, s'amplia el rang aquí, a `turnserver.conf` i a `ufw` |

Seguretat:

- **Sense credencials no es pot fer servir.** Les dona el servidor Node només als usuaris amb sessió (RIC-13) i caduquen. El secret no arriba mai al navegador.
- **No fa de pont cap a dins del servidor.** Les IP privades (la xarxa de Docker, on hi ha MySQL) i el *loopback* estan bloquejades (`denied-peer-ip`).
- **No corre com a root**, sinó amb l'usuari `nobody` de la imatge. Per això no pot llegir `/etc/letsencrypt` i el certificat se li copia a part.

### Posar-lo en marxa al servidor (un sol cop)

**Abans** que la versió amb coturn arribi a `main`, el secret ha de ser al `.env`. Si no hi és, el desplegament falla amb «Falta TURN_SECRET al .env» i els contenidors que ja funcionaven continuen en marxa.

```bash
cd /opt/casinoplaza

# el secret: només lletres i números, perquè coturn interpreta el $
echo "TURN_SECRET=$(openssl rand -hex 32)" >> .env

# la ip pública ha de ser a la interfície del servidor (a hetzner ho és): si no, caldria external-ip
ip -4 addr | grep 46.62.139.77
```

**Després** que GitHub Actions hagi desplegat la versió, coturn ja funciona per UDP i TCP. Falta el certificat per al 5349:

```bash
cd /opt/casinoplaza

# copia el certificat i reinicia coturn
deploy/coturn/certificat.sh

# que certbot el torni a copiar cada cop que renovi el certificat
ln -s /opt/casinoplaza/deploy/coturn/certificat.sh /etc/letsencrypt/renewal-hooks/deploy/casinoplaza-coturn.sh

# comprovar-ho: ha de sortir «Certificate file found» i escoltar al 3478 i al 5349
docker compose -f docker-compose.prod.yml logs coturn | grep -i -E "error|certificate"
ss -lntup | grep -E ':(3478|5349) '
```

### Provar-lo des d'una altra xarxa

Es fa des d'un mòbil o un portàtil amb **dades del mòbil**, i després des de la xarxa de l'institut. Primer, unes credencials de prova al servidor (caduquen en una hora):

```bash
cd /opt/casinoplaza
secret=$(grep '^TURN_SECRET=' .env | cut -d= -f2)
usuari="$(( $(date +%s) + 3600 )):prova"
echo "usuari: $usuari"
echo "contrasenya: $(printf %s "$usuari" | openssl dgst -sha1 -hmac "$secret" -binary | base64)"
```

A la pàgina [Trickle ICE](https://webrtc.github.io/samples/src/content/peerconnection/trickle-ice/) dels exemples de WebRTC, s'afegeix el servidor amb l'usuari i la contrasenya i es prem **Gather candidates**. Ha de sortir un candidat **`relay`** amb l'adreça `46.62.139.77`. Es prova amb les tres adreces:

- `turn:g2.daw.inspedralbes.cat:3478` (UDP)
- `turn:g2.daw.inspedralbes.cat:3478?transport=tcp`
- `turns:g2.daw.inspedralbes.cat:5349`

A la videotrucada de veritat, a `chrome://webrtc-internals` es veu si la connexió fa servir un candidat `relay`.

### Per a en Ricardo (RIC-13) i en Jordi (JOR-05)

- Al contenidor del servidor de producció hi ha `TURN_SECRET` i `TURN_HOST` (`g2.daw.inspedralbes.cat`). En local no hi són: sense `TURN_SECRET`, l'endpoint pot tornar només STUN, i a la mateixa xarxa el vídeo funciona igual.
- **Credencials:** usuari = `<caducitat, en segons Unix>:<nom o id de l'usuari>` i contrasenya = base64(HMAC-SHA1(`TURN_SECRET`, usuari)). Proposta de durada: **24 hores**. Si una credencial caduca a mitja trucada, coturn talla el relay en renovar-lo.
- El *realm* és `g2.daw.inspedralbes.cat`. Amb aquest tipus de credencials no cal per calcular-les.
- Els `iceServers` que ha de rebre el client (JOR-05):

```json
[
  { "urls": "stun:g2.daw.inspedralbes.cat:3478" },
  {
    "urls": [
      "turn:g2.daw.inspedralbes.cat:3478?transport=udp",
      "turn:g2.daw.inspedralbes.cat:3478?transport=tcp",
      "turns:g2.daw.inspedralbes.cat:5349?transport=tcp"
    ],
    "username": "1796292266:42",
    "credential": "base64 de l'HMAC-SHA1"
  }
]
```

- Per provar RIC-13 contra el TURN de veritat, en Hugo pot generar unes credencials de prova amb l'ordre de l'apartat anterior.

### Pla B si l'institut bloqueja l'UDP

1. Primer, `turn:…:3478?transport=tcp` i `turns:…:5349`, que ja hi són. Normalment n'hi ha prou.
2. Si l'institut només deixa sortir el 80 i el 443: TURN per TLS al **port 443**. El 443 ja és de Nginx, així que caldria un subdomini per al TURN (p. ex. `turn.g2.daw.inspedralbes.cat`) i el mòdul `stream` de Nginx amb `ssl_preread`, que reparteix el 443 segons el nom: el web cap a Nginx i el TURN cap a coturn. No està fet: només si la prova des de l'institut falla.

## Seguretat (HUG-09)

### Capçaleres

Les posa el Nginx del servidor a totes les respostes ([`deploy/nginx/casinoplaza.conf`](../deploy/nginx/casinoplaza.conf)), també a les d'error.

| Capçalera | Per a què |
|---|---|
| `Strict-Transport-Security: max-age=31536000` | Durant un any, el navegador entra sempre per HTTPS i ja no prova mai l'HTTP |
| `X-Content-Type-Options: nosniff` | El navegador fa servir el tipus que diu el servidor i no l'endevina (així un fitxer pujat no es pot executar com a script) |
| `Referrer-Policy: strict-origin-when-cross-origin` | A les altres webs només els arriba el nostre domini, no la ruta |
| `X-Frame-Options: DENY` i `frame-ancestors 'none'` | Ningú pot posar la web dins d'un *iframe* per enganyar l'usuari (*clickjacking*) |
| `Permissions-Policy` | La càmera i el micròfon, només per a la pròpia web. La geolocalització, els pagaments i l'USB, per a ningú |
| `Content-Security-Policy` | Què pot carregar la pàgina (vegeu més avall) |

A més, Nginx ja no diu quina versió és (`server_tokens off`) i amaga que el backend és Express (`X-Powered-By`).

**Revisat amb una eina en línia** (09/12, v0.3.1): [Mozilla Observatory](https://developer.mozilla.org/en-US/observatory/analyze?host=g2.daw.inspedralbes.cat) dona una **A+** (115/100, 12 de 12 proves superades). Per tornar-ho a comprovar, n'hi ha prou amb obrir l'enllaç.

### La CSP

```text
default-src 'self'; script-src 'self';
style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com;
img-src 'self' data: blob:; media-src 'self' blob:;
connect-src 'self' wss://g2.daw.inspedralbes.cat; worker-src 'self' blob:;
object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

- **Només scripts del mateix servidor**, i cap script en línia ni `eval`: el build de Vite no en fa servir.
- **Google Fonts:** els estils venen de `fonts.googleapis.com` i les fonts, de `fonts.gstatic.com`.
- **Imatges `data:` i `blob:`:** les fan servir Phaser (les textures internes) i la previsualització de la foto de perfil.
- **`wss:`** per al Socket.IO. La videotrucada (WebRTC) i el TURN no passen per la CSP.

**Com es va provar (09/12):** el client compilat es va servir amb aquestes capçaleres i es va recórrer amb Chrome (amb [Playwright](https://playwright.dev/)): registre, foto de perfil (pujada i mostrada), càmera, lobby i casino amb el mapa de Phaser. Resultat: cap bloqueig de la CSP i cap error de JavaScript, i les dues fonts de Google carregades. Com a control, amb la mateixa CSP però sense `fonts.gstatic.com`, la prova va detectar 24 bloqueigs.

**Si algú hi afegeix un recurs extern** (una imatge d'una altra web, una llibreria d'un CDN, un altre servei), la CSP el bloquejarà. A la consola del navegador surt «Refused to load…» amb la directiva. Cal afegir-ne l'origen a la directiva que toqui (`img-src`, `script-src`…) a `deploy/nginx/casinoplaza.conf`.

### Mida de les pujades

La foto de perfil pot ocupar com a molt **5 MB** (ho comprova el servidor, JOR-06). Nginx n'accepta fins a **6 MB** (`client_max_body_size`), perquè la petició porta l'embolcall del formulari a més de la imatge.

### Secrets

Revisió del 09/12: es van mirar **tots els commits de totes les branques** (141, també els del repositori antic) buscant fitxers `.env` reals, la carpeta `taiga/`, claus privades, tokens de GitHub, tokens JWT i contrasenyes o secrets amb valor. Només hi ha els valors d'exemple dels `.env.example` (`canvia-…`) i el secret fix que el compose de desenvolupament fa servir en local. **No s'ha filtrat cap secret**, així que no se n'ha hagut de canviar cap.

- Els secrets de veritat només són al `.env` del servidor (`MYSQL_*`, `JWT_SECRET`, `TURN_SECRET`) i a GitHub (`DEPLOY_SSH_KEY`, als *secrets* d'Actions).
- La clau privada del desplegament es va esborrar del servidor en posar-la a GitHub, i la que hi ha al servidor només pot executar l'script de desplegament.
- Els usuaris de prova amb la contrasenya `Prova1234` són només de desenvolupament: a producció no hi arriben (HUG-08).

## Pròxims passos (sprint 2)

| Història | Què |
|---|---|
| HUG-06 | Fet: HTTPS des del 30/11 (v0.1.0) i la càmera provada des d'un altre ordinador el 02/12 |
| HUG-07 | Fet: coturn a producció des del 02/12 (v0.2.1), provat amb les dades del mòbil (relay per UDP i per TLS). Vegeu [Servidor TURN](#servidor-turn-hug-07). Les credencials temporals les fa en Ricardo (RIC-13) |
| HUG-08 | Fet: `restart: unless-stopped`, healthchecks, volums persistents (MySQL i imatges pujades) i a la BD de producció només l'esquema, amb les taules ja creades (01/12). Còpia de la BD i de les fotos cada nit i abans de cada desplegament, amb les dels últims 7 dies i un script per comprovar-les i restaurar-les ([Còpies de seguretat](#còpies-de-seguretat)). Al servidor el cron s'instal·la a mà el primer cop |
| HUG-09 | Fet: a producció des de la v0.3.1 (09/12). Capçaleres de seguretat i CSP, límit de pujada coherent i cap secret a l'historial. Mozilla Observatory: **A+** ([Seguretat](#seguretat-hug-09)) |
