# Com treballem

Regles de l'equip per al codi de CasinoPlaza. L'enunciat avalua el GitFlow, que les pull requests les revisi un altre membre i que els missatges de commit siguin significatius.

## Branques (GitFlow)

| Branca | Per a què | Com hi entra el codi |
|---|---|---|
| `main` | Codi en producció. Cada versió té el seu tag (`v0.1.0`, `v0.2.0`, `v1.0.0`) | Només en Hugo hi fusiona `dev` al final de cada sprint |
| `dev` | Integració: el que funciona i està revisat. És la branca per defecte | Només per pull request amb 1 aprovació i la CI en verd |
| `feature/<ID>-descripcio` | Una per història de Taiga, sortint de `dev`. P. ex. `feature/MIG-04-moviment` | Push lliure del responsable |
| `hotfix/<descripcio>` | Correcció urgent del que hi ha en producció | Surt de `main` i es fusiona a `main` i a `dev` |

`main` i `dev` estan protegides: no s'hi pot fer push directe.

## Pas a pas

```bash
# 1. Partir de dev actualitzada
git switch dev
git pull

# 2. Crear la branca de la història
git switch -c feature/MIG-04-moviment

# 3. Treballar i fer commits petits
git add .
git commit -m "servidor: valida les posicions abans de difondre-les"

# 4. Pujar-la
git push -u origin feature/MIG-04-moviment
```

5. A GitHub, obre una **pull request cap a `dev`**. Omple la plantilla i posa-hi el teu revisor (taula de sota).
6. Quan la CI és en verd i el revisor l'aprova, fusiona-la amb **Squash and merge**, perquè cada història quedi a `dev` com un sol commit amb un bon missatge. Després esborra la branca.

Si `dev` ha avançat mentre treballaves, porta els canvis a la teva branca abans d'obrir la PR:

```bash
git switch feature/MIG-04-moviment
git pull origin dev
```

## Missatges de commit

Format: **`àmbit: què canvia`**, en present i en minúscula. Si no és evident, afegeix una línia en blanc i explica **per què**.

| Àmbit | Per a |
|---|---|
| `servidor` | Node.js, Socket.IO, API |
| `client` | Vue, Pinia, vistes |
| `phaser` | Escena, mapa, avatars |
| `webrtc` | Videotrucades |
| `bd` | Base de dades |
| `docker`, `ci` | Desplegament i integració contínua |
| `doc` | Documentació |

Exemples correctes:

```text
servidor: agrupa les posicions cada 100 ms per no saturar la xarxa
client: mostra els usuaris connectats al lobby en temps real
```

No s'accepten missatges com «canvis», «fix», «asdf» o «update». Si connecteu Taiga amb GitHub, podeu afegir `TG-<número>` al missatge perquè la targeta en quedi enllaçada.

## Pull requests

- **Petites**: idealment, menys de 400 línies i una sola història.
- **Títol** amb l'ID de la història: `[MIG-04] Moviment amb throttling i difusió agrupada`.
- **Revisió** en menys de 24 h. Si el teu revisor no pot, demana-ho a un altre membre.
- **La CI ha de passar**: lint i build del client, sintaxi del servidor i configuració de Docker Compose.

| Autor | Revisor |
|---|---|
| Hugo | Miguel |
| Miguel | Jordi |
| Jose Andres | Ricardo |
| Ricardo | Jose Andres |
| Jordi | Hugo |

En Hugo és, a més, el segon revisor de les històries crítiques: MIG-05, MIG-07, JOR-03 i MIG-09.

## Definition of Done

Una història només es tanca a Taiga quan:

- El codi és a `dev` per una pull request aprovada.
- La CI passa.
- Funciona amb `docker compose up` en local, sobre la branca `dev` actualitzada.
- Si canvia algun esdeveniment, `doc/protocol.md` està actualitzat a la mateixa PR.
- Tots els criteris d'acceptació estan marcats a Taiga.
- No hi ha errors a la consola ni `console.log` de depuració.

## Entorn de desenvolupament

Com arrencar-ho tot amb Docker: [README · Desenvolupament en local](README.md#desenvolupament-en-local-docker).
