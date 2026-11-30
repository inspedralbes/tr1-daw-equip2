# Model de dades (JOR-02)

Base de dades **MySQL 8.4** (la del `docker-compose.yml`). L'esquema és a `docker/mysql/init/01-esquema.sql` i la capa d'accés, a `db/`.

## Diagrama

```mermaid
erDiagram
    usuaris ||--o{ apostes : "fa"
    partides ||--|{ apostes : "agrupa"
    usuaris ||--o{ sessions_casino : "visita"
    sessions_casino ||--o{ coincidencies : "inclou"
    usuaris ||--o{ coincidencies : "hi coincideix"

    usuaris {
        int id PK
        varchar nom UK "2-20 caràcters"
        varchar contrasenya_hash "bcrypt"
        varchar foto "ruta a /uploads/"
        int saldo "fitxes, >= 0"
        datetime ultima_recarrega "NULL si no n'ha recollit"
        datetime creat_el
    }
    partides {
        int id PK
        enum joc "ruleta | escurabutxaques"
        varchar resultat
        datetime jugada_el
    }
    apostes {
        int id PK
        int partida_id FK
        int usuari_id FK
        varchar tipus "numero:17, vermell..."
        int quantitat "fitxes apostades, > 0"
        int premi "0 si perd"
        datetime creada_el
    }
    sessions_casino {
        int id PK
        int usuari_id FK
        datetime entrada_el
        datetime sortida_el "NULL si encara és dins"
    }
    coincidencies {
        int id PK
        int sessio_id FK
        int amb_usuari_id FK
        datetime inici_el
        datetime fi_el
    }
```

## Decisions

- **MySQL i no SQLite.** Ja és al compose, i necessitem transaccions i bloqueig de files perquè dues apostes alhora no gastin fitxes que no hi són.
- **El saldo són fitxes fictícies** (enters). Mai pot ser negatiu: ho garanteix un `CHECK` a la base de dades i, a més, `ajustarSaldo()` fa la resta en una sola `UPDATE` condicionada dins d'una transacció.
- **El nom és únic sense distingir majúscules** ni accents (col·lació `utf8mb4_0900_ai_ci`): «Anna» i «anna» són el mateix usuari.
- **Mai es desa la contrasenya**, només el hash de bcrypt (`contrasenya_hash`). El hash només el retorna `cercarCredencials()`, pensada per al login; les altres funcions no el porten.
- **Partides i apostes:** a la ruleta una partida és una ronda compartida amb moltes apostes (una per jugador); a l'escurabutxaques és una tirada amb una sola aposta.
- **Coincidències:** una trucada entre A i B es desa dues vegades, una a la sessió d'A i una a la de B, perquè el resum de cadascú es consulti només amb la seva sessió.
- **`ON DELETE CASCADE`:** si s'esborra un usuari, s'esborren les seves apostes, sessions i coincidències.
- **Les dates** es desen en UTC.

## Capa d'accés (`db/`)

| Fitxer | Què hi ha |
|---|---|
| `db/pool.js` | Pool de connexions (màxim 10), configurat amb `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` i `DB_PASSWORD` |
| `db/usuaris.js` | `crearUsuari`, `cercarPerId`, `cercarPerNom`, `cercarCredencials` i `ajustarSaldo` |
| `db/errors.js` | `UsuariExistent`, `UsuariNoTrobat`, `SaldoInsuficient` i `DadesInvalides`, tots amb un `codi` |
| `db/index.js` | Ho exporta tot: `const { usuaris, errors } = require('./db')` |

Regla: totes les consultes porten paràmetres (`?`); mai es concatenen valors dins del text SQL.

```js
const { usuaris, errors } = require('./db');

try {
  const nou = await usuaris.crearUsuari({ nom, contrasenyaHash, saldoInicial: 1000 });
} catch (e) {
  if (e instanceof errors.UsuariExistent) { /* respondre «usuari existent» */ }
}

const saldo = await usuaris.ajustarSaldo(id, -50); // saldo nou, o llança SaldoInsuficient
```

## Esquema i dades de prova

- `01-esquema.sql` crea les taules. `02-dades-prova.sql` hi afegeix 5 usuaris (`anna`, `biel`, `clara`, `dani`, `eva`), amb **contrasenya `Prova1234`** per a tots, i partides, sessions i coincidències d'exemple. `biel` ja pot recollir la recàrrega diària i `anna` encara no, per provar MIG-11.
- **S'executen sols només el primer cop**, quan el volum `db_data` és buit. Si es canvia un script, cal tornar-lo a executar esborrant el volum, amb les dades:

  ```bash
  docker compose down -v
  docker compose up
  ```

- **Producció (HUG-06):** cal muntar només `01-esquema.sql`. Les dades de prova no han d'arribar-hi.

## Com provar-ho

Amb el compose en marxa:

```bash
docker compose exec server node db/prova.js
```

La prova comprova que es cerca, es crea i es rebutja un usuari repetit, que el saldo no es pot gastar de més, i que 10 apostes simultànies amb un saldo de 100 només en deixen passar les que hi caben. Crea un usuari `prova_...` temporal i l'esborra en acabar.
