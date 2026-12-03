# Protocol V1 — Pixel Plaza

## 1. Objectiu

Aquest document defineix el protocol de comunicació entre el client i el servidor mitjançant Socket.IO.

La versió 1 del protocol gestiona:

- El registre dels jugadors.
- La validació de les dades dels jugadors.
- La llista de jugadors connectats.
- Les notificacions de connexió i desconnexió.
- Les respostes de confirmació del servidor (*acknowledgements*).

## 2. Identificació i dades dels jugadors

Cada jugador registrat tindrà les dades següents:

- `id`: identificador únic generat pel servidor mitjançant `socket.id`.
- `nombre`: nom del jugador proporcionat pel client.
- `avatar`: identificador de l'avatar seleccionat. La llista d'avatars disponibles s'ha d'acordar amb la implementació de Phaser.
- `color`: color del jugador en format hexadecimal.

Exemple:

```json
{
  "id": "socket123",
  "nombre": "Miguel",
  "avatar": "avatar-1",
  "color": "#d4a017"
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

El servidor valida les dades abans de registrar el jugador:

- El nom ha de ser una cadena de text d'entre 2 i 20 caràcters, després d'eliminar els espais inicials i finals.
- No es permeten noms duplicats, sense distingir entre majúscules i minúscules.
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

Registre rebutjat:

```json
{
  "ok": false,
  "error": "Motiu del rebuig"
}
```

El servidor utilitza aquesta resposta per comunicar al client si el registre s'ha completat correctament.

Errors possibles que pot retornar el servidor:

- `Ja estàs registrat.`
- `Dades de registre no vàlides.`
- `El nom ha de tenir entre 2 i 20 caràcters.`
- `Aquest nom ja està en ús. Tria'n un altre.`
- `Tria un avatar.`
- `Tria un color.`

### 3.2. listaJugadores

**Direcció:** Servidor → Client

Envia al jugador que acaba de registrar-se la llista completa dels jugadors connectats, incloent-hi el mateix jugador.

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
### 3.5. actualizarPosicionJugador

**Direcció:** Client → Servidor

Envia la posició, la direcció i l'estat de moviment
del jugador local al servidor.

Payload:

```json
{
  "x": 350,
  "y": 400,
  "direccio": "dreta",
  "movent": true
}
```

- `x` i `y`: coordenades del jugador.
- `direccio`: avall, amunt, esquerra o dreta.
- `movent`: indica si el jugador està caminant.

El client envia l'última posició com a màxim cada 100 ms.
Quan el jugador s'atura, també envia `movent: false`.

### 3.6. posicionesJugadores

**Direcció:** Servidor → Clients

Envia les posicions actualitzades dels jugadors
cada 100 ms si hi ha canvis pendents.

Payload:

```json
[
  {
    "id": "socket123",
    "x": 350,
    "y": 400,
    "zona": "recepcio",
    "direccio": "dreta",
    "movent": true
  }
]
```

El client actualitza les dades dels jugadors a Pinia
i les envia a Phaser mitjançant el bus d'esdeveniments.

Phaser interpola les posicions i reprodueix les
animacions segons la direcció i l'estat de moviment.

## 4. Flux de connexió i registre

1. El client estableix una connexió amb el servidor Socket.IO.
2. El servidor detecta la connexió mitjançant l'esdeveniment intern `connection`.
3. El client envia `registrarJugador` amb el nom, l'avatar i el color.
4. El servidor valida les dades rebudes.
5. Si les dades són correctes, el servidor crea i emmagatzema el jugador.
6. El servidor envia `listaJugadores` al jugador que acaba de registrar-se.
7. El servidor emet `jugadorConectado` a la resta de jugadors registrats.
8. El servidor respon al client mitjançant l'ACK amb `{ "ok": true }`.
9. Si el registre és rebutjat, el servidor respon amb `{ "ok": false, "error": "..." }`.

## 5. Flux de desconnexió

1. Un jugador perd la connexió o tanca la pàgina.
2. Socket.IO detecta la desconnexió mitjançant l'esdeveniment intern `disconnect`.
3. El servidor comprova si el jugador estava registrat.
4. Si estava registrat, l'elimina de la llista de jugadors connectats.
5. El servidor emet `jugadorDesconectado` a la resta de jugadors registrats.

## 6. Consideracions generals

- El servidor és l'autoritat sobre la informació dels jugadors connectats.
- Els identificadors dels jugadors sempre els genera el servidor.
- Els clients no poden registrar identificadors propis.
- Les dades dels jugadors s'han de validar abans del registre.
- Els noms dels jugadors no poden estar repetits, independentment de les majúscules i minúscules.
- Els esdeveniments `connection` i `disconnect` són esdeveniments interns de Socket.IO.
- Els esdeveniments definits en aquest document són esdeveniments personalitzats de l'aplicació.
- El registre utilitza el mecanisme ACK de Socket.IO per confirmar el resultat al client.
- El client espera un màxim de 5 segons la resposta del servidor abans de considerar que la petició ha fallat.

## 7. Versionat

Aquesta és la versió 1 del protocol de comunicació.

Les futures ampliacions, com la sincronització dels moviments, les posicions dels jugadors, els estats i les interaccions amb elements del casino, s'incorporaran en versions posteriors.
