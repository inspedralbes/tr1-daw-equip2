# Protocol de senyalització WebRTC (JOR-01)

Aquest document és la part de WebRTC del protocol de comunicació. Quan en Miguel publiqui `doc/protocol.md` (MIG-02), s'hi ha d'integrar o enllaçar.

El **vídeo no passa pel servidor**: viatja directe entre navegadors. El servidor de Socket.IO només reenvia l'oferta, la resposta i els candidats ICE entre usuaris de la **mateixa sala de vídeo**.

- Servidor: `senyalitzacio-webrtc.js` (carregat des de `server/sockets/index.js`).
- Client: `client/src/composables/useSalaVideo.js` (usa el socket que li passes; no en crea cap).

## Com funciona

La trucada és en **malla**: cada persona té una connexió amb cada una de les altres (màxim 6 per sala). **El nouvingut truca** a tots els qui ja hi són, i així mai es creuen dues ofertes.

```
Nouvingut (N)                 Servidor                    Present (P)
     │── webrtc:join ───────────►│                              │
     │◄── webrtc:peers [P] ──────│                              │
     │── webrtc:offer {to:P} ───►│── webrtc:offer {from:N} ────►│
     │◄─ webrtc:answer {from:P} ─│◄── webrtc:answer {to:N} ─────│
     │◄──────────── webrtc:ice (en els dos sentits) ───────────►│
     │════════════ vídeo i àudio, directe ══════════════════════│
```

## Client → servidor

| Esdeveniment | Payload | Què fa |
|---|---|---|
| `webrtc:join` | `{ sala: string (1-50), nom: string (1-20) }` | Entra a la sala de vídeo. El nom ha de coincidir amb el del compte autenticat. Si ja era en una altra, en surt. Resposta: `webrtc:peers` o `webrtc:error` |
| `webrtc:leave` | `{ sala }` (opcional) | Surt de la sala indicada. Si s'omet, surt de l'actual. Els altres reben `webrtc:peer-left` |
| `webrtc:offer` | `{ to: socketId, sdp: { type: "offer", sdp: string } }` | Oferta per a un membre de la sala |
| `webrtc:answer` | `{ to: socketId, sdp: { type: "answer", sdp: string } }` | Resposta a una oferta |
| `webrtc:ice` | `{ to: socketId, candidate: { candidate, sdpMid, sdpMLineIndex, usernameFragment } }` | Candidat ICE |

## Servidor → client

| Esdeveniment | Payload | Quan |
|---|---|---|
| `webrtc:peers` | `{ sala, peers: [{ id, nom }] }` | Només al nouvingut, amb qui ja hi era. Pot ser buit |
| `webrtc:peer-left` | `{ id }` | A tota la sala quan algú surt o es desconnecta |
| `webrtc:offer` | `{ from, nom, sdp }` | Oferta reenviada. Porta el `nom` de qui truca |
| `webrtc:answer` | `{ from, sdp }` | Resposta reenviada |
| `webrtc:ice` | `{ from, candidate }` | Candidat reenviat |
| `webrtc:error` | `{ codi, sala? }` | `DADES_INVALIDES`, `ZONA_INVALIDA` o `SALA_PLENA` |
| `webrtc:proximitat` | `{ sala: "bar-7" }` o `{ sala: null }` | Assigna o tanca una conversa del bar per als dos jugadors |

### Indicador de qui parla (JOR-09)

Cada fitxa de la ruleta, el blackjack i el bar mostra una vora verda quan detecta veu. També funciona amb la foto de perfil i pot marcar diverses persones alhora, inclòs el jugador local.

`PanelVideo` passa l'estat del micròfon de JOR-04 a `VideoTile`. El servei `detectorVeu.js` reutilitza el `MediaStream` de la fitxa. Comparteix un `AudioContext` i crea un `AnalyserNode` per participant amb micròfon. Cada 60 ms calcula el volum RMS de 2.048 mostres. L'indicador s'encén a partir de 0,03 i s'apaga després de cinc lectures seguides per sota de 0,015 (uns 300 ms). Silenciar el micròfon o perdre la pista anul·la aquest marge.

L'anàlisi és local. No demana permisos, no grava la conversa i no afegeix missatges a Socket.IO ni trànsit a WebRTC o TURN. Només el vídeo reprodueix el so. Quan canvia el flux o desapareix la fitxa, Vue retira les escoltes, cancel·la l'interval i desconnecta els nodes. L'últim detector tanca el context. Després d'un tall, la trucada espera que MIG-10 recuperi la sessió i, al bar, que el servidor assigni la sala.

**Limitacions.** Es mesura el volum, sense distingir la veu del soroll de fons. Un soroll fort pot activar la vora i una veu molt fluixa pot passar desapercebuda. Cada navegador pren les seves mesures i els indicadors poden variar entre jugadors. Si el navegador suspèn el context, cal prémer una tecla o tocar la pàgina. Sense Web Audio la trucada continua sense indicador.

### Converses al bar (JOR-07)

El servidor recorre els jugadors lliures del bar i busca per a cadascun el més proper a 100 px o menys. Cada parella té una sala exclusiva de dues persones. Si arriba algú més a prop, la parella es manté mentre tots dos siguin al bar i la distància sigui inferior a 130 px.

El client guarda la sala a Pinia. Quan també rep la zona `bar`, carrega les credencials TURN i fa el mateix `webrtc:join` que a les taules. El servidor reserva el prefix `bar-`, comprova els dos jugadors i la distància en entrar i en reenviar senyals. La sala comuna `bar` no és vàlida.

JOR-08 registra la coincidència quan entra el segon participant. En penjar, canviar de zona, sortir del casino, desconnectar-se o arribar als 130 px, el servidor tanca la coincidència i allibera la parella. Tots dos clients aturen els mitjans en rebre la sala nul·la. En penjar manualment, la mateixa parella no es torna a formar fins que se separen almenys 130 px o un dels dos surt del bar. Indicar la sala a `webrtc:leave` evita que un missatge antic tanqui la conversa següent.

## Regles del servidor

- Un senyal només es reenvia si **qui l'envia i qui el rep són a la mateixa sala**. Si no, s'ignora en silenci.
- Qui no ha fet `webrtc:join` no pot enviar senyals.
- El nom del peer s'obté del compte autenticat; el nom enviat pel client ha de coincidir.
- `from` el posa el servidor (és el `socket.id` real), mai el client: no es pot suplantar ningú.
- El destinatari ha de ser un identificador de socket de com a màxim 128 caràcters. L'SDP té un màxim de 128 KiB i el candidat ICE de 4 KiB; els camps opcionals del candidat també tenen límits de tipus i longitud.
- Si es desconnecta, el servidor avisa la sala amb `webrtc:peer-left`.

## Sense càmera ni micro

Si `getUserMedia` falla (permís denegat o càmera ocupada), primer es prova només l'àudio i, si tampoc, s'entra **només rebent**. La trucada funciona igualment.

## Com provar-ho (dos navegadors)

1. `docker compose up` i obre `http://localhost:5173/prova-video` en dues finestres.
2. Posa noms diferents, la **mateixa sala**, i prem *Entra a la trucada*. Cada finestra ha de veure l'altra.

Amb una sola webcam a Windows, la segona finestra no la podrà obrir. Per provar amb càmeres simulades, obre Chrome amb un perfil a part (si Chrome ja és obert, ignora els paràmetres):

```
"C:\Program Files\Google\Chrome\Application\chrome.exe" --use-fake-device-for-media-stream --use-fake-ui-for-media-stream --user-data-dir=%TEMP%\chrome-prova http://localhost:5173/prova-video
```

## JOR-05 — TURN amb credencials temporals

Quan dos navegadors no es poden connectar directament (el tallafocs de l'institut, les dades del mòbil...), el vídeo passa pel nostre servidor TURN.

- Cada cop que entres a una trucada, `useVideoZona` crida `obtenirIceServers` (`client/src/services/turn.js`), que demana `GET /api/turn-credentials` amb el token de la sessió (vegeu `shared/protocol-v1.md`, apartat 9). Les credencials duren 24 hores.
- `useSalaVideo(socket, { carregarIceServers })` les fa servir per a totes les connexions de la trucada. Si la petició falla, la trucada continua només amb STUN.
- `estatIce`: `carregant`, `turn`, `nomesStun` (el servidor no té `TURN_SECRET`, com en local) o `senseTurn` (no s'han pogut demanar). En els dos últims casos, la nostra càmera del panell diu «sense TURN» i el `title` del panell ho explica.
- Cada 3 segons es mira per on va cada connexió (`getStats`): la càmera de l'altre diu **Directa** o **TURN**. Serveix per comprovar, a les proves entre xarxes diferents, que el TURN funciona.

## Pendent (històries següents)

- **MIG-02:** moure els noms d'aquests esdeveniments a `shared/eventos.js`.
- Reconnexió si cau el socket (JOR-10): ara, si el servidor es reinicia, cal tornar a entrar.

## JOR-03 — Videotrucada automàtica per zones

Quan un jugador entra a la zona de ruleta (`roulette`) o blackjack (`blackjack`), s'uneix automàticament a la videotrucada de la taula.

- En sortir de la zona, es tanca la trucada i s'alliberen la càmera i el micròfon.
- En canviar de taula, es tanca la trucada anterior i s'inicia la nova.
- Els participants s'actualitzen al store `llamada`.
- El servidor comprova que el jugador estigui a la zona de la taula abans de permetre l'entrada.
- S'evita que una petició de permisos pendent iniciï una trucada d'una zona anterior.

Nou codi d'error de `webrtc:error`:

- `ZONA_INVALIDA`: el jugador no està a la zona de la taula sol·licitada.

### Proves realitzades

- Entrada i sortida automàtica de les trucades.
- Connexió amb tres usuaris.
- Actualització dels participants.
- Canvi de taula.
- Desconnexió d'un jugador.
- Canvis ràpids de zona.

JOR-04 — Panell de videotrucada i controls

S'ha integrat un panell de videotrucada a la pantalla del casino reutilitzant el component VideoTile.vue.

Funcionalitats

Graella de vídeos dels participants de la taula.

Activació i desactivació del micròfon.

Activació i desactivació de la càmera.

Sortida manual de la videotrucada.

Aplicació de les preferències seleccionades a la pantalla d'entrada.

Indicadors de disponibilitat i estat de la càmera i el micròfon.

Nou esdeveniment

Client → servidor: actualizarEstadoLlamada

Payload:

enLlamada: boolean

microActivo: boolean

camaraActiva: boolean

El servidor valida les dades, comprova que el jugador pertanyi a una sala de vídeo i distribueix l'estat mitjançant l'esdeveniment jugadorActualizado.

Aquestes propietats es podran utilitzar a RIC-06 per mostrar l'estat dels altres jugadors.

En sortir de la trucada, els tres valors es restableixen a false.

## JOR-06 — Foto de perfil

Els jugadors poden pujar una foto de perfil que es mostra durant les videotrucades quan la càmera està apagada o no està disponible.

- El servidor recupera la foto de la base de dades quan es registra un jugador al Socket.IO.
- Les dades del jugador inclouen el camp `foto`, de tipus `string` o `null`.
- `PanelVideo.vue` obté la fotografia i l'estat de la càmera de cada participant.
- `VideoTile.vue` mostra el vídeo, la fotografia o el text «Sense vídeo».
- L'element de vídeo es manté actiu perquè l'àudio continuï funcionant amb la càmera apagada.

No s'han afegit nous esdeveniments de senyalització WebRTC.

La pujada de fotografies es realitza mitjançant l'API HTTP, documentada a `doc/api.md`.
