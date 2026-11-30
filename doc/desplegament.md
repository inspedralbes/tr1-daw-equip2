# Desplegament

> **Estat (30/11):** tenim servidor, el tallafocs està actiu i l'HTTPS funciona a **https://g2.daw.inspedralbes.cat**. De moment hi ha una pàgina provisional: l'aplicació s'hi desplega al sprint 2 (HUG-05, HUG-06 i HUG-07).

## Entorns

| Entorn | Branca | On | Per a què |
|---|---|---|---|
| Local | La teva | `docker compose up` a l'ordinador ([README](../README.md#desenvolupament-en-local-docker)) | Desenvolupar |
| Servidor | `dev` durant el sprint, `main` a cada versió | https://g2.daw.inspedralbes.cat | Provar entre ordinadors (la càmera només funciona amb HTTPS) i la versió que s'avalua. Cada versió de `main` té tag |

Només tenim un domini, així que staging i producció comparteixen servidor: durant el sprint s'hi desplega `dev` i, a cada versió, `main`. Si cal tenir-los separats, s'ha de demanar un segon subdomini.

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

Quan hi hagi les imatges de producció (HUG-05), el lloc de Nginx deixa de servir la pàgina provisional i passa a fer de proxy cap als contenidors. El certificat no s'ha de tocar.

| Ruta | Va a |
|---|---|
| `/` | Contenidor del client (el build de Vue), a `127.0.0.1:8080` |
| `/socket.io/` | Contenidor del servidor, a `127.0.0.1:3000`, amb WebSocket |
| `/api/` i `/uploads/` | Contenidor del servidor, a `127.0.0.1:3000` |

Els contenidors publiquen els ports només a `127.0.0.1`, així que des de fora només s'hi pot entrar per Nginx.

## Pròxims passos (sprint 2)

| Història | Què |
|---|---|
| HUG-05 | Imatges de producció: el client multietapa (build de Vue servit per Nginx dins del contenidor) i el servidor només amb les dependències de producció. Compose de producció amb els ports a `127.0.0.1` |
| HUG-06 | Canviar el lloc de Nginx perquè faci de proxy cap als contenidors, desplegar `dev` i desar la configuració de Nginx al repositori |
| HUG-07 | coturn al Docker Compose, amb el certificat de Let's Encrypt per al port 5349 (les credencials temporals les fa en Ricardo, RIC-13). Comprovar que els ports del TURN arriben des de fora |
| HUG-08 | Producció des de `main`: `restart: unless-stopped`, healthchecks, volums persistents (MySQL i imatges pujades) i còpia de seguretat de la BD |
| HUG-09 | Capçaleres de seguretat a Nginx (HSTS, CSP…), límit de mida de les pujades i cap secret al repositori |
