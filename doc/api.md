# API HTTP del servidor

Les rutes HTTP del servidor Node. Els esdeveniments de Socket.IO són a [`shared/protocol-v1.md`](../shared/protocol-v1.md).

- **Adreça:** en local, `http://localhost:3000/api`. A producció, `https://g2.daw.inspedralbes.cat/api` (Nginx la passa al servidor).
- **Format:** les peticions i les respostes són JSON. El cos d'una petició pot ocupar com a molt 10 KB.
- **Errors:** sempre `{ "error": "missatge", "codigo": "CODI" }`. El client mostra el missatge segons el `codigo` (`client/src/services/auth.js`).

## Salut

### `GET /api/health`

Diu si el servidor funciona (MIG-01). El fa servir el *healthcheck* de producció i la CI.

```json
{ "ok": true, "mensaje": "Servidor funcionando correctamente" }
```

## Autenticació (MIG-07)

- Les contrasenyes es desen xifrades amb **bcrypt** (cost 10). Mai es guarden ni s'envien en clar, i el *hash* tampoc surt mai del servidor.
- En registrar-se o iniciar sessió es rep un **token JWT** que caduca en **24 hores**. Està signat amb `JWT_SECRET`, del `.env`, i només porta l'id i el nom de l'usuari.
- El client envia el token a les rutes que el necessiten (`Authorization: Bearer <token>`) i en connectar-se al Socket.IO (`io(url, { auth: { token } })`).
- El registre admet fins a 20 peticions per IP cada 15 minuts. El login admet fins a 30 peticions per IP i 5 per compte cada 15 minuts; un login correcte reinicia el comptador del compte. Les peticions limitades responen 429 `RATE_LIMITED` amb `Retry-After`. Els comptadors són locals al procés del servidor.
- Les respostes HTTP i el transport de Socket.IO inclouen `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` i `X-Permitted-Cross-Domain-Policies`. CORS continua limitat al `CLIENT_ORIGIN` configurat.

### `POST /api/auth/registre`

Crea un compte amb **1000 fitxes**.

```json
{ "nom": "anna", "contrasenya": "Prova1234" }
```

- `nom`: de 2 a 20 caràcters (sense comptar els espais dels extrems). No es pot repetir, tampoc canviant majúscules per minúscules.
- `contrasenya`: de 8 a 72 caràcters (bcrypt no fa servir els que passen de 72).

**201:**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs…",
  "usuari": { "id": 6, "nom": "anna", "saldo": 1000, "foto": null }
}
```

| Estat | `codigo` | Quan |
|---|---|---|
| 400 | `DADES_INVALIDES` | El nom o la contrasenya no compleixen les regles, o el JSON està mal format |
| 409 | `USUARI_EXISTENT` | El nom ja està registrat |
| 429 | `RATE_LIMITED` | S'ha superat el límit de peticions d'autenticació |

### `POST /api/auth/login`

```json
{ "nom": "anna", "contrasenya": "Prova1234" }
```

**200:** el mateix que el registre, `{ token, usuari }`.

| Estat | `codigo` | Quan |
|---|---|---|
| 401 | `CREDENCIALS_INCORRECTES` | El nom no existeix o la contrasenya és incorrecta |
| 429 | `RATE_LIMITED` | S'ha superat el límit de peticions d'autenticació |

Si el nom no existeix, la resposta és **la mateixa i triga el mateix** que si la contrasenya és incorrecta: així no es pot esbrinar quins noms estan registrats.

### `GET /api/auth/jo`

L'usuari de la sessió, amb el saldo actual de la BD. El client la crida en obrir l'aplicació per recuperar la sessió desada.

Capçalera: `Authorization: Bearer <token>`

**200:**

```json
{ "usuari": { "id": 6, "nom": "anna", "saldo": 990, "foto": null } }
```

| Estat | `codigo` | Quan |
|---|---|---|
| 401 | `TOKEN_INVALID` | No hi ha token, és fals o ha caducat, o el compte ja no existeix |

### Rutes noves que necessitin sessió

Amb el *middleware* `requereixSessio` de [`server/config/auth.js`](../server/config/auth.js). Si el token no és vàlid respon 401 `TOKEN_INVALID`; si ho és, deixa l'usuari a `req.usuari = { id, nom }`:

```js
const { requereixSessio } = require('../config/auth');

router.get('/turn-credentials', requereixSessio, (req, res) => {
  // req.usuari.id, req.usuari.nom
});
```
## Foto de perfil (JOR-06)

### `POST /api/perfil/foto`

Permet a un usuari autenticat pujar o substituir la seva foto de perfil.

- Capçalera: `Authorization: Bearer <token>`.
- Format de la petició: `multipart/form-data`.
- Camp del fitxer: `foto`.
- Formats acceptats: JPEG, PNG i WebP.
- Mida màxima del fitxer: 5 MB.
- Límit de dimensions de la imatge original: 25 milions de píxels.

El servidor comprova el contingut real de la imatge amb Sharp, corregeix l'orientació, la redimensiona a 256 × 256 píxels i la converteix a WebP amb qualitat 80.

La fotografia es desa a `uploads/` amb l'identificador de l'usuari. La ruta es guarda a la columna `foto` de la taula `usuaris`.

**200:**

```json
{
  "ok": true,
  "foto": "/uploads/1.webp"
}
```

| Estat | `codigo` | Quan |
|---|---|---|
| 400 | `FORMAT_INVALID` | El fitxer no és una imatge vàlida o el format no està permès |
| 400 | `FOTO_OBLIGATORIA` | No s'ha enviat cap fitxer |
| 401 | `TOKEN_INVALID` | La sessió no és vàlida |
| 413 | `FOTO_MASSA_GRAN` | El fitxer supera els 5 MB |
| 500 | `ERROR` | Error intern del servidor |

### `GET /uploads/:fitxer`

Permet consultar públicament una foto de perfil desada al servidor.

Exemple: `/uploads/1.webp`.

Les fotografies es mantenen en un volum persistent de Docker en producció. No es desen al repositori Git.

### Integració amb el client

El component reutilitzable `SelectorFoto.vue` permet seleccionar i pujar una fotografia des de la pantalla d'entrada.

La ruta de la fotografia es conserva al store `sesion` i es recupera en iniciar o restaurar la sessió.

Els altres jugadors reben la ruta de la foto mitjançant les dades del jugador de Socket.IO.

El component `VideoTile.vue` mostra la fotografia quan la càmera està apagada o no està disponible, mantenint la recepció de l'àudio.

Si el jugador no té fotografia, es mostra el text «Sense vídeo».

## Errors generals

| Estat | `codigo` | Quan |
|---|---|---|
| 400 | `DADES_INVALIDES` | El cos no és JSON vàlid o passa de 10 KB |
| 500 | `ERROR` | Error del servidor, per exemple si la BD no respon. El detall queda al registre del servidor, no s'envia al client |

## Com provar-ho

Les proves unitàries del backend no necessiten el servidor ni la base de dades:

```bash
npm test
```

Amb `docker compose up` en marxa:

```bash
cd client
node test-auth.mjs
```

Prova el registre, el login (també amb l'usuari de prova `anna` / `Prova1234`), `/api/auth/jo` amb tokens vàlids, falsos i caducats, i la connexió del Socket.IO amb token i sense.

## Estadístiques i rànquing (JOR-08)

Les visites al casino, les partides i les coincidències entre jugadors es registren a la base de dades MySQL.

### GET /api/estadistiques/resum

Retorna les estadístiques de l'última visita de l'usuari.

Requereix autenticació mitjançant JWT.

**Resposta 200:**

```json
{
  "entrada_el": "2026-12-10T10:00:00.000Z",
  "sortida_el": "2026-12-10T10:10:00.000Z",
  "companys": ["biel"],
  "partides": {
    "ruleta": 2,
    "escurabutxaques": 3
  },
  "apostes": 5,
  "apostat": 50,
  "premis": 60,
  "balanc": 10,
  "premiMaxim": 30
}
```

Si la visita encara està activa, `sortida_el` és `null`.

Si l'usuari no ha visitat mai el casino, retorna un error 404 amb el codi `SENSE_VISITES`.

### GET /api/estadistiques/perfil

Retorna les estadístiques acumulades de l'usuari autenticat.

Requereix autenticació mitjançant JWT.

**Resposta 200:**

```json
{
  "usuari": {
    "id": 1,
    "nom": "anna",
    "foto": null,
    "saldo": 1510
  },
  "partides": 5,
  "partidesPerJoc": {
    "ruleta": 2,
    "escurabutxaques": 3
  },
  "apostes": 5,
  "apostat": 50,
  "premis": 60,
  "balanc": 10,
  "premiMaxim": 30,
  "visites": 1,
  "durada_segons": 600
}
```

El premi màxim és `null` si l'usuari encara no té apostes registrades.

Les visites i la durada acumulada corresponen a sessions finalitzades.

### GET /api/ranking

Ruta pública que retorna els 10 jugadors amb més fitxes.

Els jugadors s'ordenen per saldo descendent i, en cas d'empat, per nom ascendent.

**Resposta 200:**

```json
{
  "ranquing": [
    {
      "posicio": 1,
      "nom": "clara",
      "foto": null,
      "saldo": 3200
    },
    {
      "posicio": 2,
      "nom": "anna",
      "foto": null,
      "saldo": 1510
    }
  ]
}
```

### Funcionament de la persistència

- Les sessions es registren quan el jugador entra i surt del casino.
- Les sessions es finalitzen quan el servidor detecta una desconnexió.
- Les coincidències es registren entre els participants d'una mateixa sala de videotrucada.
- Les tirades d'escurabutxaques es desen a les taules `partides` i `apostes`.
- El saldo i les tirades d'escurabutxaques s'actualitzen dins d'una mateixa transacció.
- El balanç es calcula restant les fitxes apostades dels premis rebuts.
- Només es comptabilitzen les partides resoltes.

### Limitacions

Les tirades antigues que no es van desar a la base de dades no apareixen a les estadístiques.

Les coincidències indiquen que els jugadors han compartit una sala de vídeo, no que hagin mantingut una conversa efectiva.

Les sessions que queden obertes després d'una caiguda completa del servidor no es recuperen automàticament.

Les partides d'una visita s'identifiquen mitjançant la data de creació de les apostes.

### Integració amb el client

S'han desactivat les simulacions de JAN-10 i JAN-12 perquè el resum, el perfil i el rànquing utilitzin les dades reals del servidor.