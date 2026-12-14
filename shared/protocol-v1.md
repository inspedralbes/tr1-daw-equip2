# Protocol V1 — Pixel Plaza

## 1. Objectiu

Aquest document defineix el protocol de comunicació entre el client i el servidor mitjançant Socket.IO.

La versió 1 del protocol gestiona:

- El registre i la validació dels jugadors.
- La llista de jugadors connectats.
- Les notificacions de connexió i desconnexió.
- La gestió de l'estat dels jugadors (lobby i casino).
- La validació i sincronització dels moviments.
- La recàrrega diària de fitxes des de la caixa (MIG-11).
- La difusió periòdica de les posicions dels jugadors.
- Les respostes de confirmació del servidor (*acknowledgements*).

## 2. Identificació i dades dels jugadors

### 2.1. Connexió amb sessió (MIG-07)

Per connectar-se al Socket.IO cal haver iniciat sessió ([`doc/api.md`](../doc/api.md)). El client envia el token al *handshake*:

```js
const socket = io(URL_SERVIDOR, { auth: { token } })
```

- Sense token, o amb un token fals o caducat, el servidor rebutja la connexió: al client arriba `connect_error` amb el missatge `TOKEN_INVALID`.
- Si el token és vàlid, el servidor sap de quin compte és el socket (`socket.data.usuari = { id, nom }`). D'aquí surten el nom del jugador i el saldo de fitxes.

### 2.2. Dades dels jugadors

Cada jugador registrat tindrà les dades següents:

- `id`: identificador únic generat pel servidor mitjançant `socket.id`.
- `nombre`: el nom del compte amb què s'ha iniciat sessió.
- `avatar`: identificador de l'avatar seleccionat.
- `color`: color del jugador en format hexadecimal.
- `estado`: estat actual del jugador (`lobby` o `casino`).
- `x` i `y`: coordenades actuals del jugador dins del casino.
- `zona`: zona del casino on es troba el jugador.
- `reconectando`: indica que el jugador ha perdut temporalment la connexió i conserva
  l'estat durant el període de gràcia.

Exemple:

```json
{
  "id": "socket123",
  "nombre": "Miguel",
  "avatar": "avatar-1",
  "color": "#d4a017",
  "estado": "casino",
  "x": 400,
  "y": 250,
  "zona": "recepcio"
}
```

El servidor és responsable de generar i gestionar els identificadors dels jugadors.

## 3. Esdeveniments

### 3.1. registrarJugador

**Direcció:** Client → Servidor

Permet registrar un jugador al servidor.

Payload:

```json
{
  "nombre": "Miguel",
  "avatar": "avatar-1",
  "color": "#d4a017"
}
```

En una reconexió automàtica, el client envia `recuperar: true`. Si la pàgina s'ha
recarregat, un registre normal del mateix compte també recupera l'estat pendent.
El servidor només recupera el registre associat a la identitat validada del
*handshake*; no accepta cap identificador de jugador del payload.

El servidor valida les dades rebudes:

- El nom és **el del compte** de la sessió (MIG-07): el `nombre` que envia el client no es fa servir, perquè ningú es pugui fer passar per un altre.
- Un mateix compte no pot ser dues vegades dins (p. ex. en dues pestanyes): la segona rep l'error `Ja ets dins del casino en una altra pestanya.`
- L'avatar ha de ser una cadena de fins a 30 caràcters i només pot contenir lletres minúscules, números i guions.
- El color ha de tenir el format hexadecimal `#RRGGBB`.
- Un mateix socket no pot registrar-se més d'una vegada.

**Resposta del servidor (ACK):**

Registre correcte:

```json
{
  "ok": true
}
```

Recuperació correcta:

```json
{
  "ok": true,
  "recuperado": true,
  "jugador": { "id": "socket456", "estado": "casino", "x": 400, "y": 250 },
  "jugadores": [
    { "id": "socket456", "estado": "casino", "x": 400, "y": 250 },
    { "id": "socket789", "estado": "lobby", "x": null, "y": null }
  ],
  "manoBlackjack": null
}
```

La llista completa de jugadors també es retorna al camp `jugadores` de l'ACK.
`manoBlackjack` conté la mà activa del jugador o `null`. Si el client demana
explícitament recuperar-la després de l'expiració, el servidor respon
`codigo: "RECUPERACION_EXPIRADA"`; un registre normal comença una partida nova.

Registre rebutjat:

```json
{
  "ok": false,
  "error": "Motiu del rebuig"
}
```

Errors possibles:

- `Ja estàs registrat.`
- `Dades de registre no vàlides.`
- `RECUPERACION_EXPIRADA` (al camp `codigo`): la finestra de recuperació ha acabat.
- `El nom ha de tenir entre 2 i 20 caràcters.`
- `Aquest nom ja està en ús. Tria un altre.`
- `Tria un avatar.`
- `Tria un color.`

### 3.2. listaJugadores

**Direcció:** Servidor → Client

En un registre nou, envia al jugador la llista completa dels jugadors connectats,
incloent-hi el mateix jugador. En una recuperació no s'emet aquest esdeveniment:
la llista actualitzada s'inclou al camp `jugadores` de l'ACK de `registrarJugador`.

Payload:

```json
[
  {
    "id": "socket123",
    "nombre": "Miguel",
    "avatar": "avatar-1",
    "color": "#d4a017"
  },
  {
    "id": "socket456",
    "nombre": "Anna",
    "avatar": "avatar-2",
    "color": "#2e86de"
  }
]
```

### 3.3. jugadorConectado

**Direcció:** Servidor → Altres clients registrats

Notifica als altres jugadors registrats que un jugador nou s'ha connectat.

Payload:

```json
{
  "id": "socket789",
  "nombre": "Jordi",
  "avatar": "avatar-3",
  "color": "#ff0000"
}
```

### 3.4. jugadorDesconectado

**Direcció:** Servidor → Altres clients registrats

Notifica que un jugador registrat s'ha desconnectat.

Payload:

```json
"socket123"
```

El servidor només envia aquesta notificació si el jugador havia completat el registre.

### 3.5. actualizarEstadoJugador

**Direcció:** Client → Servidor

Permet canviar l'estat del jugador entre el lobby i el casino.

Payload:

```json
{
  "estado": "casino"
}
```

Els estats disponibles són:

- `lobby`: el jugador es troba al vestíbul.
- `casino`: el jugador es troba dins del casino.

Quan el jugador entra al casino, el servidor li assigna la posició inicial (`SPAWN`, el punt `playerSpawn` del mapa) i la zona corresponent.

Si la recepció ja és plena, el jugador no es queda fora: apareix al passadís de sobre la recepció (el punt `spawnPassadis` de la capa `spawn` del mapa), que no és cap zona. El client col·loca el jugador a les `x` i `y` que rep. Només es rebutja l'entrada (`La recepció està plena.`) si el mapa no té aquest punt.

**Resposta del servidor (ACK):**

```json
{
  "ok": true,
  "jugador": {
    "id": "socket123",
    "nombre": "Miguel",
    "avatar": "avatar-1",
    "color": "#d4a017",
    "estado": "casino",
    "x": 640,
    "y": 864,
    "zona": "reception",
    "direccio": "avall",
    "movent": false
  }
}
```

Si l'operació és rebutjada:

```json
{
  "ok": false,
  "error": "Motiu del rebuig"
}
```

Quan el jugador torna al lobby, el servidor elimina les seves coordenades i la seva zona.

El servidor emet `jugadorActualizado` per notificar el canvi a tots els clients.

### 3.6. actualizarPosicionJugador

**Direcció:** Client → Servidor

Permet enviar al servidor la posició actual del jugador mentre es mou pel casino.

Payload:

```json
{
  "x": 400,
  "y": 250,
  "direccio": "dreta",
  "movent": true
}
```

- `x` i `y`: coordenades del jugador.
- `direccio`: un dels valors `avall`, `amunt`, `esquerra` o `dreta`.
- `movent`: un booleà que indica si el jugador està caminant.

El client envia l'última posició com a màxim cada 100 ms.
Quan el jugador s'atura, també envia `movent: false`.

El servidor valida el moviment abans d'actualitzar la posició:

- El jugador ha d'estar dins del casino.
- Les coordenades han de ser vàlides dins del mapa.
- `direccio` i `movent` han de tenir els tipus i valors permesos.
- La velocitat màxima permesa és de 160 píxels per segon, amb un marge addicional de 40 píxels.

**Resposta del servidor (ACK):**

Moviment correcte:

```json
{
  "ok": true
}
```

Moviment rebutjat:

```json
{
  "ok": false,
  "error": "Motiu del rebuig"
}
```
Si el servidor rebutja el moviment, el client recupera
l'última posició acceptada i emet l'esdeveniment
`jugador:corregir-posicio` pel bus perquè Phaser
corregeixi la posició del jugador.

### 3.7. posicionesJugadores

**Direcció:** Servidor → Clients

Difon les posicions actualitzades dels jugadors.

El servidor agrupa les posicions pendents i les envia periòdicament cada 100 ms per reduir el nombre de missatges.

Payload:

```json
[
  {
    "id": "socket123",
    "x": 400,
    "y": 250,
    "zona": "roulette",
    "direccio": "dreta",
    "movent": true
  },
  {
    "id": "socket456",
    "x": 520,
    "y": 300,
    "zona": "roulette",
    "direccio": "avall",
    "movent": false
  }
]
```

Cada element conté l'identificador del jugador, les seves coordenades, la zona, la direcció i l'estat de moviment.

El client actualitza les dades dels jugadors a Pinia i les envia a Phaser mitjançant el bus d'esdeveniments.

Phaser interpola les posicions i reprodueix les animacions segons la direcció i l'estat de moviment.

### 3.8. enviarMissatge

**Direcció:** Client → Servidor

Envia un missatge al xat (MIG-06). El panell del xat del client és `PanelChat.vue` (JAN-07).

Payload:

```json
{
  "canal": "mesa",
  "text": "Algú per una partida?"
}
```

- `canal`: `general` (tot el casino) o `mesa` (només els de la mateixa zona).
- `text`: el missatge.

La zona no s'envia: el servidor fa servir la zona on és el jugador.

El servidor valida el missatge abans de repartir-lo:

- El jugador ha d'estar dins del casino.
- El canal ha de ser `general` o `mesa`. Per escriure a `mesa`, el jugador ha de ser en una zona.
- Els caràcters de control (salts de línia, tabuladors…) es tornen espais i es treuen els espais de les puntes.
- El text no pot quedar buit ni passar de 200 caràcters.
- Com a molt 5 missatges cada 5 segons per jugador.

L'HTML del text no s'escapa al servidor: el client el pinta amb `{{ }}` de Vue, que ja l'escapa. Si s'escapés als dos llocs, un `<` es veuria com `&lt;`. Per això el client no ha de fer servir mai `v-html` amb els missatges.

**Resposta del servidor (ACK):**

Missatge enviat:

```json
{
  "ok": true
}
```

Missatge rebutjat:

```json
{
  "ok": false,
  "error": "Massa missatges seguits. Espera uns segons."
}
```

Els errors ja venen en català per mostrar-los a l'usuari: `Has d'estar dins del casino.`, `Missatge no vàlid.`, `Canal no vàlid.`, `No ets a cap taula.`, `El missatge és buit.`, `Màxim 200 caràcters.` i `Massa missatges seguits. Espera uns segons.`

### 3.9. missatgeXat

**Direcció:** Servidor → Clients

Reparteix un missatge del xat. Si el canal és `general`, arriba a tots els jugadors que són dins del casino. Si és `mesa`, només als que són a la mateixa zona que l'autor. També arriba a l'autor, que el veu com els altres.

Payload:

```json
{
  "id": "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed",
  "canal": "mesa",
  "zona": "roulette",
  "autor": {
    "id": "socket123",
    "nombre": "Miguel",
    "color": "#d4a017"
  },
  "text": "Algú per una partida?",
  "hora": 1796292266000
}
```

- `id`: identificador únic del missatge. El client el fa servir per no repetir-lo.
- `zona`: la zona de l'autor si el canal és `mesa`, o `null` si és `general`.
- `hora`: el moment en què el servidor l'ha rebut, en mil·lisegons (`Date.now()`).

### 3.10. tirarEscurabutxaques

**Direcció:** Client → Servidor

Fa una tirada a una escurabutxaques (MIG-08). **El resultat el decideix el servidor**, perquè ningú pugui fer trampes canviant el codi del navegador. El client (RIC-07) només fa l'animació dels rodets i s'atura en el resultat que rep.

Payload:

```json
{
  "maquina": "slot_01",
  "aposta": 10
}
```

- `maquina`: el nom de la màquina al mapa (`slot_01` a `slot_10`, capa `interactives`).
- `aposta`: les fitxes que s'hi juguen, un nombre enter de l'1 al 100.

El servidor comprova, per aquest ordre:

- El jugador ha d'estar dins del casino.
- La màquina ha d'existir.
- El jugador ha de ser a la zona de les màquines (`slots`). No n'hi ha prou que el client ho digui.
- L'aposta ha de ser un nombre enter de l'1 al 100.
- No es pot tirar de nou fins que han passat 2 segons des de l'última tirada, el temps de l'animació dels rodets.
- El jugador ha de tenir prou fitxes.

Després resta l'aposta, genera els tres rodets a l'atzar (amb `crypto.randomInt`) i suma el premi:

| Resultat | Premi |
|---|---|
| Tres 7️⃣ | L'aposta × 50 |
| Tres ⭐ | L'aposta × 20 |
| Tres 🔔 | L'aposta × 15 |
| Tres 🍇 | L'aposta × 10 |
| Tres 🍋 | L'aposta × 8 |
| Tres 🍒 | L'aposta × 5 |
| Dos d'iguals | Es recupera l'aposta |
| Cap d'igual | Es perd l'aposta |

De mitjana, la màquina torna el 91,7 % del que s'hi aposta.

**Saldo:** és el del compte, a la BD (`usuaris.saldo`): es conserva entre sessions. Un compte nou en té 1000. La tirada primer resta l'aposta amb una operació atòmica (si no n'hi ha prou, no canvia res) i després suma el premi, així que dues tirades alhora no poden gastar més fitxes de les que hi ha. Desar cada tirada a les taules `partides` i `apostes` (per a les estadístiques, JOR-08) encara no està fet.

**Resposta del servidor (ACK):**

Tirada feta:

```json
{
  "ok": true,
  "rodets": ["🍒", "🍒", "🍋"],
  "premi": 10,
  "saldo": 1000
}
```

- `rodets`: els tres símbols on s'han d'aturar els rodets.
- `premi`: les fitxes guanyades (0 si es perd).
- `saldo`: el saldo nou del jugador. El client l'ha de mostrar en lloc del que tenia.

Tirada rebutjada:

```json
{
  "ok": false,
  "error": "La màquina encara gira."
}
```

Els errors ja venen en català: `Has d'estar dins del casino.`, `Màquina no vàlida.`, `Has de ser a prop d'una màquina.`, `L'aposta ha de ser un nombre enter entre 1 i 100.`, `La màquina encara gira.` i `No tens prou fitxes.`

**Funcionament del client (RIC-07):**

- Quan el jugador s'apropa a una màquina,
  es mostra el text `Prem E`.
- En prémer E, Phaser emet l'esdeveniment
  `slot:obrir` amb l'identificador de la màquina.
- Vue obre la finestra de l'escurabutxaques
  i bloqueja els controls de moviment.
- El jugador selecciona l'aposta i inicia la tirada.
- El client envia `tirarEscurabutxaques` al servidor
  i inicia l'animació dels rodets.
- L'animació té una durada mínima de dos segons.
- Durant la tirada no es pot modificar l'aposta,
  tornar a tirar ni tancar la finestra.
- Els rodets s'aturen en el resultat rebut del servidor.
- Es mostra el premi i s'actualitza el saldo a Pinia.
- Si la tirada és rebutjada, es mostra l'error.
- Si no es pot confirmar la tirada, s'avisa el
  jugador que comprovi el saldo.
- En tancar la finestra, es recuperen els controls
  de moviment.

**Esdeveniment del bus:**

| Esdeveniment | Direcció | Dades |
|---|---|---|
| `slot:obrir` | Phaser → Vue | Identificador de la màquina |

### 3.11. Blackjack: repartirBlackjack, demanarCartaBlackjack, plantarseBlackjack i doblarBlackjack

**Direcció:** Client → Servidor (totes amb resposta)

Cada jugador juga la seva mà contra el crupier a una de les dues taules de la zona `blackjack`. **Tot ho porta el servidor**: barreja la baralla (52 cartes, amb `crypto.randomInt`), reparteix, fa jugar el crupier i paga. El client només envia les jugades i ensenya el que rep.

| Esdeveniment | Payload | Què fa |
|---|---|---|
| `repartirBlackjack` | `{ "taula": "blackjack_01", "aposta": 10 }` | Resta l'aposta i reparteix 2 cartes al jugador i 2 al crupier (una de cara avall) |
| `demanarCartaBlackjack` | `{}` | Una carta més. Amb 21 o més, la mà s'acaba sola |
| `plantarseBlackjack` | `{}` | El crupier juga i la mà s'acaba |
| `doblarBlackjack` | `{}` | Només amb les 2 primeres cartes: resta l'aposta un altre cop, una sola carta més i la mà s'acaba |

- `taula`: `blackjack_01` o `blackjack_02` (capa `interactives` del mapa).
- `aposta`: un nombre enter de l'1 al 100, com a l'escurabutxaques.

**Regles:**

- L'As val 11 o 1 (el que no et faci passar de 21). J, Q i K valen 10.
- **Blackjack** = 21 amb les dues primeres cartes. Si el jugador o el crupier en tenen, la mà s'acaba en repartir.
- El crupier demana carta fins a tenir **17 o més** (també amb un As que valgui 11) i llavors es planta.
- Només hi ha una mà en joc per jugador.

| Resultat | Què es torna (l'aposta ja s'ha restat) |
|---|---|
| `blackjack` | L'aposta + 3/2 de l'aposta, arrodonit cap avall (aposta 10 → 25) |
| `guanya` | L'aposta × 2 |
| `empat` | L'aposta |
| `perd` | Res |

**On cal ser:** per **començar** una mà cal ser al casino i a la zona `blackjack` (el servidor ho comprova). Per **acabar-la** n'hi ha prou d'estar al casino: si t'allunyes de la taula a mitja mà, la pots acabar igualment. Si et desconnectes a mitja mà, l'aposta es perd.

**Resposta (ACK):**

```json
{
  "ok": true,
  "ma": {
    "taula": "blackjack_01",
    "aposta": 10,
    "jugador": [{ "valor": "10", "pal": "♠" }, { "valor": "6", "pal": "♥" }],
    "crupier": [{ "valor": "K", "pal": "♦" }, { "amagada": true }],
    "puntsJugador": 16,
    "puntsCrupier": 10,
    "potDoblar": true,
    "acabada": false,
    "resultat": null,
    "premi": 0
  },
  "saldo": 990
}
```

- Mentre es juga, la segona carta del crupier és `{ "amagada": true }`: **no s'envia** (si no, es podria llegir a les eines del navegador). `puntsCrupier` només compta les cartes que es veuen.
- Quan `acabada` és `true`: totes les cartes del crupier, `resultat` (`blackjack`, `guanya`, `empat` o `perd`) i `premi` (les fitxes que es tornen).
- `saldo`: el saldo del compte a la BD després de la jugada. El client l'ha de mostrar en lloc del que tenia.

Errors (ja en català): `Has d'estar dins del casino.`, `Has de ser a una taula de blackjack.`, `Taula no vàlida.`, `L'aposta ha de ser un nombre enter entre 1 i 100.`, `Ja tens una mà en joc.`, `No tens cap mà en joc.`, `Només pots doblar amb les dues primeres cartes.`, `No tens prou fitxes.`, `No tens prou fitxes per doblar.` i `Espera un moment.` (dues jugades de la mateixa mà alhora).

**Pendent:** desar les mans a `partides` i `apostes` (JOR-08). La columna `partides.joc` és un `ENUM('ruleta', 'escurabutxaques')`: caldrà afegir-hi `'blackjack'`.

**Client:** `client/src/services/blackjack.js` (les quatre jugades) i `client/src/components/casino/PanelBlackjack.vue`, que surt a `CasinoView` quan ets a la zona. Prova: `cd client && node test-blackjack.mjs`.

### 3.12. Ruleta: entrarMesaRuleta, apostarRuleta, estadoMesaRuleta i resultadoRuleta (MIG-09)

A la zona `roulette` hi ha dues taules (`roulette_01` i `roulette_02`, capa `interactives` del mapa). Cada taula té la seva ronda i tothom qui hi és juga la mateixa. **Tot ho porta el servidor**: el temps, el número (amb `crypto.randomInt`) i els premis.

**Com entres a una taula:** ho decideix el servidor per la posició. Quan et mous a menys de 100 px del centre d'una taula (`RADIO_MESA_RULETA` a `shared/zonas.js`), et fica a la sala de Socket.IO de la taula i t'envia l'estat. Quan te n'allunyes, et treu i t'envia `{ "mesaId": null }`. El client també ho pot demanar amb `entrarMesaRuleta` (el panell ho fa en sortir, per si l'estat s'ha perdut).

**Una ronda:**

| Fase (`estado`) | Durada | Què passa |
|---|---|---|
| `apostant` | 20 s | Es pot apostar. `cierre` diu quan s'acaben les apostes |
| `girant` | 4 s | La ruleta gira. Ja no es pot apostar |
| `resolta` | 5 s | Arriba `resultadoRuleta` amb el número i els premis. Després comença una altra ronda |

Si quan s'acaba la pausa ja no queda ningú a la taula, no se n'obre cap més: tornarà a començar quan algú s'hi acosti.

| Esdeveniment | Direcció | Payload |
|---|---|---|
| `entrarMesaRuleta` | Client → Servidor (amb resposta) | `{}` → `{ "ok": true, "mesaId": "roulette_01" }` |
| `apostarRuleta` | Client → Servidor (amb resposta) | `{ "tipo": "color", "valor": "rojo", "cantidad": 25 }` → `{ "ok": true, "saldo": 975 }` |
| `estadoMesaRuleta` | Servidor → els de la taula | L'estat de la ronda (a sota) |
| `resultadoRuleta` | Servidor → els de la taula | El número i les apostes amb el premi |

**Apostes** (`cantidad`: un enter de l'1 al 100; es resta del saldo en apostar):

| `tipo` | `valor` | Es torna (amb l'aposta) |
|---|---|---|
| `numero` | 0–36 | × 36 |
| `color` | `rojo` o `negro` | × 2 |
| `paridad` | `par` o `impar` | × 2 |
| `mitad` | `bajo` (1–18) o `alto` (19–36) | × 2 |
| `docena` | 1, 2 o 3 | × 3 |
| `columna` | 1, 2 o 3 | × 3 |

Amb el 0 només guanya qui hi ha apostat com a número. De moment el panell (JAN-09) només ofereix número, color i parell/senar.

**estadoMesaRuleta** (quan algú entra, quan algú aposta i a cada canvi de fase):

```json
{
  "mesaId": "roulette_01",
  "partidaId": 153,
  "estado": "apostant",
  "cierre": 1765300000000,
  "numero": null,
  "color": null,
  "apuestas": [
    { "usuarioId": 6, "jugador": "hugo", "tipo": "color", "valor": "rojo", "cantidad": 25, "premio": 0, "saldo": 975, "pagoCorrecto": true }
  ]
}
```

- `partidaId`: la fila de `partides` de la ronda (el panell l'ensenya com a número de ronda).
- `numero` i `color` (`rojo`, `negro` o `verde`): només en `resolta`, per a qui arriba durant la pausa.
- `{ "mesaId": null }`: ja no ets a cap taula.

**resultadoRuleta:**

```json
{
  "mesaId": "roulette_01",
  "numero": 17,
  "color": "negro",
  "apuestas": [
    { "usuarioId": 6, "jugador": "hugo", "tipo": "color", "valor": "rojo", "cantidad": 25, "premio": 0, "saldo": 975, "pagoCorrecto": true }
  ]
}
```

- `premio`: les fitxes que es tornen per aquella aposta (0 si perd). Ja s'han sumat al saldo a la BD.
- `pagoCorrecto: false`: no s'ha pogut pagar (error de la BD); el servidor ho apunta al registre.

Errors (en català): `Has d'estar dins del casino.`, `Has d'estar a prop d'una taula de ruleta.`, `No s'ha pogut iniciar la taula de ruleta.`, `No estàs dins d'una taula de ruleta.`, `Les apostes estan tancades.`, `Aposta no vàlida.`, `No s'ha pogut identificar el teu compte.`, `No tens prou fitxes.` i `No s'ha pogut registrar l'aposta.`

**BD:** cada ronda és una fila de `partides` (`joc = 'ruleta'`, amb `mesa_id`, `estat`, `tanca_apostes_el` i `resolta_el`) i cada aposta, una fila d'`apostes`. Les columnes noves són a `docker/mysql/init/03-mig09-ruleta.sql`. Els scripts d'inici només s'executen amb el volum buit: en una BD que ja existeix (producció) cal executar aquell `ALTER TABLE` a mà.

**Client:** `client/src/services/ruleta.js` tradueix aquests esdeveniments al format del panell (`stores/ruleta.js`, en català: `vermell`, `parell`…), i `client/src/components/casino/PanelRuleta.vue` és el panell, que surt a `CasinoView` quan ets a la zona.

### 3.13. Recàrrega diària a la caixa (MIG-11)

**Direcció:** Client → Servidor (amb resposta ACK).

| Esdeveniment | Payload | Resposta correcta |
|---|---|---|
| `reclamarRecargaCaja` | `{}` | `{ "ok": true, "fichas": 200, "saldo": 225 }` |

El servidor identifica el compte només amb `socket.data.usuari.id` i comprova la posició guardada al servidor: el jugador ha d'estar al casino i a un màxim de 48 píxels del punt `caixa` del mapa. El payload no admet identificador, saldo, import ni coordenades.

La recàrrega suma 200 fitxes si el saldo actual és inferior a 50 i han passat almenys 24 hores des de `usuaris.ultima_recarrega`. En cas contrari, l'ACK retorna `{ "ok": false, "codigo": "...", "error": "..." }`. Tant el saldo com la data es llegeixen i actualitzen a MySQL dins d'una transacció amb bloqueig de fila.

Errors: `Petició de recàrrega no vàlida.`, `No s’ha pogut identificar el teu compte.`, `Has d’estar dins del casino.`, `Has d’estar a prop de la caixa.`, `Només pots reclamar-la si tens menys de 50 fitxes.` i `La recàrrega només està disponible cada 24 hores.`

**Client:** Phaser mostra l'indicador de la tecla E (`game/indicadorTecla.js`) amb el text «Recàrrega» a prop de la caixa. Vue obre el panell i actualitza el saldo de Pinia únicament amb el valor confirmat pel servidor.


### 3.14. Consulta de l'estat de la recàrrega (RIC-10)

**Direcció:** Client → Servidor (amb resposta ACK).

| Esdeveniment | Payload | Resposta correcta |
|---|---|---|
| `consultarRecargaCaja` | `{}` | `{ "ok": true, "saldo": 25, "disponible": true, "tempsRestant": 0, "fichas": 200 }` |

El servidor identifica el compte amb `socket.data.usuari.id` i comprova que el jugador és dins del casino i a prop de la caixa, amb les mateixes validacions que MIG-11.

La consulta no modifica el saldo ni la data de l'última recàrrega.

**Dades de la resposta:**

- `saldo`: saldo actual de l'usuari.
- `disponible`: indica si el saldo és inferior a 50 fitxes i han passat les 24 hores necessàries.
- `tempsRestant`: mil·lisegons que falten perquè acabi el període d'espera. Si no hi ha espera, retorna 0.
- `fichas`: quantitat de fitxes de la recàrrega (200).

En cas d'error, l'ACK retorna `{ "ok": false, "error": "..." }`.

**Client:** `PanelCaja.vue` consulta l'estat quan s'obre la caixa i després de reclamar la recàrrega. Mostra la disponibilitat o el temps restant en hores i minuts, i desactiva el botó quan la recàrrega no està disponible. Quan acaba el temps d'espera, torna a consultar el servidor. El temporitzador s'atura quan es tanca el panell.


### 3.15. Barra del bar: demanarBeguda i begudaServida

**Direcció:** Client → Servidor (amb resposta ACK) i Servidor → tots els clients.

| Esdeveniment | Payload | Resposta correcta |
|---|---|---|
| `demanarBeguda` | `{ "producte": "cervesa" }` | `{ "ok": true, "producte": "cervesa", "saldo": 995 }` |
| `begudaServida` | `{ "id": "<socket>", "nombre": "Anna", "producte": "cervesa", "icona": "🍺" }` | (l'envia el servidor a tothom) |

Les consumicions són simbòliques: es paguen amb fitxes i no donen cap avantatge al joc. La carta i els preus són al servidor (`server/sockets/bar.js`): `refresc` 3, `cervesa` 5, `coctel` 15 i `xampany` 50 fitxes. El client en té una còpia a `client/src/services/bar.js` només per pintar-la.

El servidor identifica el compte amb `socket.data.usuari.id` i comprova la posició guardada al servidor: el jugador ha de ser al casino i dins del rectangle `barra` de la capa `interactives` del mapa (davant del mostrador del bar), amb 16 píxels de marge. El payload només admet `producte`. El cobrament fa servir `usuaris.ajustarSaldo` (atòmic) i entre dues begudes del mateix jugador han de passar 2 segons.

Errors: `Aquesta beguda no és a la carta.`, `No s’ha pogut identificar el teu compte.`, `Has d’estar dins del casino.`, `Has d’estar a la barra del bar.`, `El cambrer encara t’està servint l’anterior.` i `No tens prou fitxes.`

**Client:** Phaser mostra l'indicador de la tecla E amb «Demanar» a sobre del jugador quan és a la barra i, en prémer-la, Vue obre `PanelBar.vue`. Quan arriba `begudaServida`, la icona de la beguda surt a sobre de qui l'ha demanada i els altres jugadors del bar reben un avís («L'Anna s'ha pres una cervesa»).

## 4. Flux de connexió i registre

1. El client inicia sessió per HTTP (`/api/auth/login` o `/api/auth/registre`) i rep un token.
2. El client estableix una connexió amb el servidor Socket.IO amb el token al *handshake*. Si el token no és vàlid, la connexió es rebutja (`TOKEN_INVALID`).
3. El client envia `registrarJugador` amb l'avatar i el color. El nom és el del compte.
   Si és una reconexió automàtica, inclou `recuperar: true`.
4. El servidor valida les dades i comprova la identitat autenticada.
5. Si hi ha un registre pendent del mateix compte dins dels 30 segons, el servidor
   restaura el jugador existent;
   altrament, si és un registre nou vàlid, crea i emmagatzema el jugador.
6. En un registre nou, el servidor envia `listaJugadores`. En una recuperació,
   inclou la llista actualitzada a l'ACK com a `jugadores`.
7. El servidor emet `jugadorConectado` a la resta en un registre nou. En una
   recuperació, els altres jugadors reben `jugadorDesconectado` per l'ID antic
   i `jugadorConectado` pel nou.
8. El servidor respon al client mitjançant l'ACK amb `{ "ok": true }`.
9. Si el registre és rebutjat, respon amb `{ "ok": false, "error": "..." }`.

## 5. Flux de desconnexió

1. Un jugador perd la connexió o tanca la pàgina.
2. Socket.IO detecta la desconnexió mitjançant l'esdeveniment intern `disconnect`.
3. El servidor comprova si el jugador estava registrat.
4. Si és una pèrdua de transport (`transport close`, `transport error` o `ping timeout`),
   el servidor marca el jugador com a `reconectando` i conserva la posició, la zona,
   la sessió del casino i l'estat de joc durant 30 segons. Emet `jugadorActualizado`;
   els altres clients mostren l'estat temporal.
5. Si el mateix compte torna abans de 30 segons amb un token vàlid, el servidor
   substitueix l'ID del socket i restaura el jugador, la posició, la sessió del casino
   i l'estat de joc. La mà activa de blackjack i la participació en la ronda de ruleta
   es conserven; la recuperació no torna a cobrar l'aposta. El socket recuperat rep la
   llista actualitzada al camp `jugadores` de l'ACK de `registrarJugador`, no mitjançant
   `listaJugadores`. Si correspon, es torna a unir a la sala de ruleta i rep l'estat de
   la ronda. A la resta els envia `jugadorDesconectado` per l'ID antic i
   `jugadorConectado` pel nou.
6. Si no torna abans de 30 segons, el servidor elimina el registre i emet
   `jugadorDesconectado`. Les sortides voluntàries i les desconnexions iniciades pel
   servidor continuen eliminant el jugador immediatament.

## 6. Zones, ocupació i proximitat al bar (MIG-05)

El servidor carrega les zones i les seves capacitats directament de la capa
`zones` del mapa de Tiled (`client/public/assets/maps/casino.json`).

Quan un jugador canvia de zona, el servidor emet:

- `jugadorEntraZona`: informa que un jugador entra en una zona. Inclou
  les dades públiques del jugador i el nom de la zona.
- `jugadorSaleZona`: informa que un jugador surt d'una zona. Inclou
  l'identificador, el nom del jugador i la zona que abandona.
- `ocupacionZonaActualizada`: informa de la llista de jugadors presents,
  l'ocupació actual i la capacitat màxima de la zona.

El servidor comprova la capacitat abans de permetre l'entrada. Si la zona
és plena, rebutja el moviment mitjançant l'ACK amb `ok: false`.

**Proximitat al bar:**

El servidor calcula la distància entre el jugador i el rectangle del bar.
Es considera que un jugador és a prop quan es troba a 100 píxels o menys.

- `jugadorCercaBar`: s'emet quan el jugador entra al radi de proximitat.
  Inclou l'identificador, el nom i la distància.
- `jugadorSaleCercaBar`: s'emet quan el jugador surt del radi de proximitat.
  Inclou l'identificador, el nom i la distància.

Aquests esdeveniments són emesos pel servidor mitjançant Socket.IO.

**Videotrucades al bar (JOR-07)**

Per formar parelles, el servidor mesura la distància entre dos jugadors dins de la zona `bar`. Els avisos de MIG-05 mesuren la distància al rectangle i són independents de la trucada.

| Sentit | Esdeveniment | Dades i efecte |
| --- | --- | --- |
| Servidor → parella | `webrtc:proximitat` | `{ "sala": "bar-7" }` quan dos jugadors lliures són a 100 px o menys. Només ells hi poden entrar. |
| Client → servidor | `webrtc:join` | `{ "sala": "bar-7", "nom": "Anna" }`. El segon participant inicia la coincidència de JOR-08. |
| Client → servidor | `webrtc:leave` | `{ "sala": "bar-7" }` per penjar. La mateixa parella haurà de separar-se 130 px o sortir del bar abans de tornar a coincidir. |
| Servidor → parella | `webrtc:proximitat` | `{ "sala": null }` a partir de 130 px, en penjar, sortir de la zona o desconnectar-se. |

Vegeu el [protocol WebRTC](../doc/protocol-webrtc.md) per a la senyalització i TURN.

### 6.1. Visualització de les zones i ocupació (RIC-05)

Quan el jugador entra en una zona, Phaser ressalta
la zona i mostra el seu nom. Quan en surt, deixa
de ressaltar-la.

L'ocupació es calcula a partir de les dades dels
jugadors rebudes del servidor i guardades a Pinia.

Cada zona mostra l'ocupació actual i la capacitat
màxima (per exemple, 3/6).

Quan una zona és plena, es mostra el text `Plena`
en vermell. El servidor és el responsable de
permetre o rebutjar l'entrada a la zona.

**Esdeveniments del bus:**

| Esdeveniment | Direcció | Dades |
|---|---|---|
| `zona:actual` | Vue → Phaser | Identificador de zona o `null` |
| `zones:ocupacio` | Vue → Phaser | Ocupació de cada zona |
| `zona:entrada` | Vue → Bus | Identificador de zona |
| `zona:sortida` | Vue → Bus | Identificador de zona |
| `jugador:corregir-posicio` | Servei Socket.IO → Phaser | `{ x, y }` |

Els esdeveniments d'entrada i sortida només
s'emeten quan el jugador canvia de zona.

## 7. Consideracions generals

- Només es pot connectar al Socket.IO qui ha iniciat sessió: el token va al *handshake* (MIG-07).
- El servidor és l'autoritat sobre la informació dels jugadors connectats.
- Els identificadors dels jugadors sempre els genera el servidor.
- Els clients no poden registrar identificadors propis.
- Les dades dels jugadors es validen abans del registre.
- Els noms dels jugadors no poden estar repetits, independentment de les majúscules i minúscules.
- Els esdeveniments `connection` i `disconnect` són esdeveniments interns de Socket.IO.
- Els esdeveniments definits en aquest document són esdeveniments personalitzats de l'aplicació.
- El registre i les operacions que requereixen confirmació utilitzen el mecanisme ACK de Socket.IO.
- El client espera un màxim de 5 segons la resposta del servidor abans de considerar que la petició ha fallat.
- Les posicions dels jugadors es difonen en lots cada 100 ms.
- Només es processen els moviments dels jugadors que es troben dins del casino.
- Només poden fer servir el xat els jugadors que es troben dins del casino.
- Els resultats dels jocs (escurabutxaques, blackjack i ruleta) els decideix sempre el servidor.

## 8. Versionat

Aquesta és la versió 1 del protocol de comunicació.

Inclou el registre i la gestió dels jugadors, els canvis d'estat entre el lobby i el casino, la sincronització dels moviments en temps real, el xat general i de taula, l'escurabutxaques, el blackjack i la ruleta.


## 9. Credencials temporals TURN (RIC-13)

### 9.1. GET /api/turn-credentials

Retorna els servidors STUN i TURN amb les credencials
temporals necessàries per establir les videotrucades.

Només els jugadors amb una sessió vàlida poden
sol·licitar aquestes credencials (MIG-07).

**Capçalera de la petició:**

```http
Authorization: Bearer <token>
```

**Resposta del servidor (200):**

```json
{
    "iceServers": [
        {
            "urls": "stun:g2.daw.inspedralbes.cat:3478"
        },
        {
            "urls": [
                "turn:g2.daw.inspedralbes.cat:3478?transport=udp",
                "turn:g2.daw.inspedralbes.cat:3478?transport=tcp",
                "turns:g2.daw.inspedralbes.cat:5349?transport=tcp"
            ],
            "username": "1796835606:Ricardo",
            "credential": "contrasenya_generada"
        }
    ]
}
```

**Generació de les credencials:**

- L'usuari té el format `caducitat:nom`.
- El nom s'obté de la sessió autenticada.
- La caducitat s'expressa en segons Unix.
- Les credencials caduquen al cap de 86400 segons
  (24 hores).
- La contrasenya es calcula amb HMAC-SHA1 i Base64.
- El secret s'obté de la variable d'entorn `TURN_SECRET`.
- El servidor TURN es configura amb `TURN_HOST`.
- El valor per defecte de `TURN_HOST` és
  `g2.daw.inspedralbes.cat`.
- El realm de coturn és `g2.daw.inspedralbes.cat`.
- El secret no s'envia mai al client ni es guarda al codi.

**Entorn local:**

Si no hi ha `TURN_SECRET`, l'endpoint retorna només STUN.

```json
{
    "iceServers": [
        {
            "urls": "stun:g2.daw.inspedralbes.cat:3478"
        }
    ]
}
```

**Codis de resposta:**

- 200: Credencials generades correctament o només STUN
  si no hi ha secret configurat.
- 401: El jugador no té una sessió vàlida.
- 500: Error en la generació de les credencials.

**Resposta del servidor (401):**

```json
{
    "error": "Sessió no vàlida o caducada.",
    "codigo": "TOKEN_INVALID"
}
```

**Resposta del servidor (500):**

```json
{
    "error": "No es poden generar les credencials TURN"
}
```

**Pendent:**

- Confirmar la durada de les credencials amb en Hugo.
- Validar les credencials amb el servidor coturn real.
