# Protocol V1 — Pixel Plaza

## 1. Objectiu

Aquest document defineix el protocol de comunicació entre el client i el servidor mitjançant Socket.IO.

La primera versió del protocol gestiona el registre dels jugadors, les notificacions de connexió i desconnexió i la llista de jugadors connectats.

## 2. Identificació dels jugadors

Cada jugador tindrà les dades següents:

- `id`: identificador únic generat pel servidor mitjançant `socket.id`.
- `nombre`: nom del jugador proporcionat pel client durant el registre.
- `avatar` *(canvi Jose)*: identificador del personatge, p. ex. `avatar-1` (minúscules, números i guions, màxim 30). La llista d'avatars s'ha d'acordar amb Phaser.
- `color` *(canvi Jose)*: color hexadecimal de 6 dígits, p. ex. `#d4a017`.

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

El servidor comprova que el nom sigui vàlid i registra el jugador.

> **Canvis proposats per Jose (JAN-02)** respecte a la versió de Miguel:
>
> - El payload porta també `avatar` i `color`, i el servidor els valida.
> - El nom ha de tenir **entre 2 i 20 caràcters** (abans, entre 1 i 20) i **no es pot repetir** (sense distingir majúscules).
> - El servidor **respon** amb l'*acknowledgement* de Socket.IO, perquè el client sàpiga si ha entrat:
>
> ```js
> socket.emit('registrarJugador', { nombre, avatar, color }, (resposta) => {
>   // resposta = { ok: true }  o  { ok: false, error: 'El nom ha de tenir entre 2 i 20 caràcters.' }
> })
> ```
>
> Errors possibles (el text es pot mostrar directament a la interfície): `Ja estàs registrat.` · `Dades de registre no vàlides.` · `El nom ha de tenir entre 2 i 20 caràcters.` · `Aquest nom ja està en ús. Tria'n un altre.` · `Tria un avatar.` · `Tria un color.`

### 3.2. listaJugadores

**Direcció:** Servidor → Client

Envia al jugador que acaba de registrar-se la llista de jugadors que ja estan connectats, incloent-hi el mateix jugador.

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

**Direcció:** Servidor → Altres clients

Notifica als altres jugadors registrats que un jugador nou s'ha connectat.

Payload:

```json
{
  "id": "socket789",
  "nombre": "Jordi",
  "avatar": "avatar-3",
  "color": "#b3261e"
}
```

### 3.4. jugadorDesconectado

**Direcció:** Servidor → Altres clients

Notifica que un jugador registrat s'ha desconnectat.

Payload:

```json
"socket123"
```

El servidor només ha d'enviar aquesta notificació si el jugador havia completat el registre.

## 4. Flux de connexió

1. El client estableix una connexió amb el servidor Socket.IO.
2. El servidor detecta la connexió mitjançant l'esdeveniment `connection`.
3. El client envia `registrarJugador` amb el seu nom, avatar i color.
4. El servidor valida les dades i registra el jugador. Si no són vàlides, respon `{ ok: false, error }` i no el registra *(canvi Jose)*.
5. El servidor envia `listaJugadores` al nou jugador.
6. El servidor emet `jugadorConectado` a la resta de jugadors registrats.
7. El servidor respon `{ ok: true }` al nou jugador *(canvi Jose)*.

## 5. Flux de desconnexió

1. Un jugador perd la connexió o tanca la pàgina.
2. Socket.IO detecta la desconnexió mitjançant l'esdeveniment `disconnect`.
3. El servidor elimina el jugador de la llista de jugadors connectats.
4. El servidor emet `jugadorDesconectado` a la resta de jugadors.

## 6. Consideracions generals

- El servidor és l'autoritat sobre la informació dels jugadors connectats.
- Els identificadors dels jugadors sempre els genera el servidor.
- Els clients no poden registrar identificadors propis.
- Els noms dels jugadors han de ser validats abans del registre.
- Els esdeveniments `connection` i `disconnect` són esdeveniments interns de Socket.IO.
- Els esdeveniments definits en aquest document són esdeveniments personalitzats de l'aplicació.

## 7. Versionat

Aquesta és la versió 1 del protocol de comunicació.

Les futures ampliacions, com la sincronització de moviments, les posicions dels jugadors i les interaccions amb elements del casino, s'incorporaran en versions posteriors.