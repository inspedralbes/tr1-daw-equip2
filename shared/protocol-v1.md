# Protocol V1 — Pixel Plaza

## 1. Objectiu

Aquest document defineix el protocol de comunicació entre el client i el servidor mitjançant Socket.IO.

La primera versió del protocol gestiona el registre dels jugadors, les notificacions de connexió i desconnexió i la llista de jugadors connectats.

## 2. Identificació dels jugadors

Cada jugador tindrà les dades següents:

- `id`: identificador únic generat pel servidor mitjançant `socket.id`.
- `nombre`: nom del jugador proporcionat pel client durant el registre.

El servidor és responsable de generar i gestionar els identificadors dels jugadors.

## 3. Esdeveniments

### 3.1. registrarJugador

**Direcció:** Client → Servidor

Permet registrar un jugador al servidor.

Payload:

```json
{
  "nombre": "Miguel"
}
```

El servidor comprova que el nom sigui vàlid i registra el jugador.

### 3.2. listaJugadores

**Direcció:** Servidor → Client

Envia al jugador que acaba de registrar-se la llista de jugadors que ja estan connectats, incloent-hi el mateix jugador.

Payload:

```json
[
  {
    "id": "socket123",
    "nombre": "Miguel"
  },
  {
    "id": "socket456",
    "nombre": "Anna"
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
  "nombre": "Jordi"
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
3. El client envia `registrarJugador` amb el seu nom.
4. El servidor valida el nom i registra el jugador.
5. El servidor envia `listaJugadores` al nou jugador.
6. El servidor emet `jugadorConectado` a la resta de jugadors registrats.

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