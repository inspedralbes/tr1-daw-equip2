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

La CI valida `docker-compose.prod.yml`, compila les dues imatges i aixeca els contenidors a cada PR: tots han de sortir `healthy` i `/api/health` ha de contestar. Així un Dockerfile trencat es veu abans d'arribar al servidor.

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

L'script baixa l'última versió de `main`, aixeca els contenidors i espera que tots estiguin `healthy`, esborra les imatges velles, actualitza Nginx si n'ha canviat la configuració i apunta el desplegament al registre.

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

- A producció només es munta [`docker/mysql/init/01-esquema.sql`](../docker/mysql/init/01-esquema.sql). El fitxer `02-dades-prova.sql` és només per a desenvolupament: té usuaris amb una contrasenya coneguda i no ha d'arribar mai al servidor.
- MySQL executa l'esquema només el primer cop, quan el volum és buit. Si s'afegeix un altre fitxer d'esquema, s'ha d'afegir també al `docker-compose.prod.yml`, i al servidor s'aplica a mà, perquè la BD ja existeix.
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

## Pròxims passos (sprint 2)

| Història | Què |
|---|---|
| HUG-06 | Fet el 30/11 (v0.1.0). Falta comprovar que la càmera s'obre des d'un altre ordinador, quan hi hagi la videotrucada a `main` |
| HUG-07 | coturn al Docker Compose, amb el certificat de Let's Encrypt per al port 5349 (les credencials temporals les fa en Ricardo, RIC-13). Comprovar que els ports del TURN arriben des de fora |
| HUG-08 | Fet: `restart: unless-stopped`, healthchecks, volums persistents (MySQL i imatges pujades) i a la BD de producció només l'esquema, amb les taules ja creades (01/12). Falta la còpia de seguretat de la BD |
| HUG-09 | Capçaleres de seguretat a Nginx (HSTS, CSP…), límit de mida de les pujades i cap secret al repositori |
