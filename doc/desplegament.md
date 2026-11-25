# Desplegament

> **Estat:** preparació (sprint 1). Falta la resposta de l'institut sobre el servidor (HUG-04). El desplegament real és del sprint 2 (HUG-05, HUG-06 i HUG-07).

## Entorns

| Entorn | Branca | On | Per a què |
|---|---|---|---|
| Local | La teva | `docker compose up` a l'ordinador ([README](../README.md#desenvolupament-en-local-docker)) | Desenvolupar |
| Staging | `dev` | Servidor de l'institut, amb HTTPS | Provar entre ordinadors (la càmera només funciona amb HTTPS) |
| Producció | `main` | Servidor de l'institut, amb HTTPS | La versió que s'avalua. Cada versió té tag |

## Què necessitem del servidor

| Requisit | Per què |
|---|---|
| Accés SSH amb un usuari per a l'equip | Desplegar i mantenir els contenidors |
| Docker i Docker Compose v2 instal·lats | Tota l'aplicació s'aixeca amb `docker compose` |
| Ports **80 i 443 TCP** oberts | Web (HTTP redirigeix a HTTPS) |
| Port **3478 TCP i UDP** | Servidor TURN (coturn) per a les videotrucades entre xarxes diferents |
| Port **5349 TCP** | TURN per TLS, el pla B si l'UDP està bloquejat |
| Rang **UDP 49160–49200** | Ports de relay del TURN |
| Un **nom de domini** (o subdomini) que apunti al servidor | Certificat HTTPS vàlid |
| Saber si el servidor és **accessible des de fora** de l'institut | Decideix com obtenim el certificat (taula de sota) |

## Sol·licitud (per enviar)

> Bon dia,
>
> Som l'equip 2 del projecte transversal (CasinoPlaza: Hugo, Miguel, Jose Andres, Ricardo i Jordi). Per desplegar l'aplicació necessitaríem un servidor amb:
>
> - Accés SSH per a un usuari de l'equip.
> - Docker i Docker Compose v2.
> - Els ports 80 i 443 TCP oberts, i per a les videotrucades (servidor TURN) el 3478 TCP/UDP, el 5349 TCP i el rang UDP 49160–49200.
> - Un nom de domini o subdomini que hi apunti, per poder tenir HTTPS (el navegador només deixa fer servir la càmera amb HTTPS).
>
> També ens aniria bé saber si el servidor serà accessible des de fora de la xarxa de l'institut, perquè d'això depèn com obtenim el certificat.
>
> Moltes gràcies,
> Hugo (equip 2)

## Resposta de l'institut

*Per omplir quan arribi: IP o domini, usuari SSH, si hi ha Docker, quins ports s'obren i si és accessible des de fora.*

## Com obtindrem el certificat HTTPS

| Si el servidor… | Certificat | Comentari |
|---|---|---|
| És accessible des d'Internet i té domini | **Let's Encrypt** (Certbot o Caddy) | El més senzill: es renova sol |
| Només és accessible des de la xarxa interna, però tenim un domini | **Let's Encrypt amb validació DNS-01** (p. ex. DuckDNS) | Certificat real encara que la IP sigui privada |
| Només té IP interna i no hi ha domini | **mkcert** | Cal instal·lar la CA de mkcert a cada ordinador de la demo |

## Pla B si el servidor arriba tard

Si divendres 27 de novembre no hi ha servidor, el staging es fa en un portàtil de l'equip amb `docker compose` i un certificat de mkcert, per no endarrerir les proves de vídeo del sprint 2. El risc està recollit al [pla d'execució](pla-execucio.md#8-riscos).

## Pròxims passos (sprint 2)

| Història | Què |
|---|---|
| HUG-05 | Imatges de producció: client multietapa amb Nginx (SPA i proxy de `/api`, `/socket.io` i `/uploads`) i servidor amb només les dependències de producció |
| HUG-06 | HTTPS al servidor i staging des de `dev` |
| HUG-07 | coturn al Docker Compose (les credencials temporals les fa en Ricardo, RIC-13) |
