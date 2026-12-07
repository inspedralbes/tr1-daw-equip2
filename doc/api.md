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

### `POST /api/auth/login`

```json
{ "nom": "anna", "contrasenya": "Prova1234" }
```

**200:** el mateix que el registre, `{ token, usuari }`.

| Estat | `codigo` | Quan |
|---|---|---|
| 401 | `CREDENCIALS_INCORRECTES` | El nom no existeix o la contrasenya és incorrecta |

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

## Errors generals

| Estat | `codigo` | Quan |
|---|---|---|
| 400 | `DADES_INVALIDES` | El cos no és JSON vàlid o passa de 10 KB |
| 500 | `ERROR` | Error del servidor, per exemple si la BD no respon. El detall queda al registre del servidor, no s'envia al client |

## Com provar-ho

Amb `docker compose up` en marxa:

```bash
cd client
node test-auth.mjs
```

Prova el registre, el login (també amb l'usuari de prova `anna` / `Prova1234`), `/api/auth/jo` amb tokens vàlids, falsos i caducats, i la connexió del Socket.IO amb token i sense.
