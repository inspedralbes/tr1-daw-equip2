# Bus d'esdeveniments entre Vue i Phaser

## Funcionament del bus

Hem creat el fitxer `eventBus.js` dins de la carpeta `client/src/services` per poder comunicar Vue amb Phaser.

La idea és que Vue i Phaser puguin enviar-se informació sense dependre directament l'un de l'altre. D'aquesta manera, Phaser s'encarrega del joc i Vue de la interfície i les dades de la sessió.

Per fer aquesta comunicació utilitzem `EventEmitter` de Phaser i tres mètodes:

- `emit()`: per enviar un esdeveniment.
- `on()`: per escoltar un esdeveniment.
- `off()`: per deixar d'escoltar un esdeveniment.

## Esdeveniments actuals

| Esdeveniment | Sentit | Dades |
|---|---|---|
| `preparat` | Phaser → Vue | Cap |
| `perfil:local` | Vue → Phaser | `nom`, `color` i `avatar`. L'avatar tria el personatge (`game/personatges.js`) i el color, l'anell dels peus |
| `xarxa:jugadors` | Vue → Phaser | Diccionari de jugadors remots amb id, nombre, avatar, color, x, y, direccio i movent |
| `jugador-mogut-local` | Phaser → Vue | x, y, direccio i movent |
| `teclat:bloquejar` | Vue → Phaser | `true` mentre s'escriu al xat (JAN-07), `false` en acabar. L'escena desactiva el teclat i deixa de capturar W, A, S, D, les fletxes i l'espai |
| `joc:marge-dret` | Vue → Phaser | Píxels de pantalla que tapa el xat translúcid per la dreta (0 si està plegat o a sota, al mòbil). La càmera deixa el jugador al mig de la part lliure |
| `joc:marge-baix` | Vue → Phaser | Píxels de pantalla que tapa la taula de joc (blackjack o ruleta) per baix (0 si no hi és o si va a sota, al mòbil). La càmera puja el jugador al mig de la part lliure, amb una animació curta |
| `trucada:local` | Vue → Phaser | `{ enLlamada, microActivo, camaraActiva }` del jugador local. L'escena ensenya les icones de la trucada a sobre del nom (RIC-06) |
| `premi:gran` | Vue → Vue | `{ nombre, fichas }` quan algú guanya un premi (escurabutxaques, ruleta). Si és de 500 fitxes o més, surt l'avís (JAN-11) |
| `ruleta:estado` | Vue → Vue | El que envia el servidor a `estadoMesaRuleta` (MIG-09), tal qual. `socket.js` el passa a `services/ruleta.js`, que el tradueix per al store |
| `ruleta:resultado` | Vue → Vue | El que envia el servidor a `resultadoRuleta`: el número i els premis de la ronda. També el tradueix `services/ruleta.js` |
| `ruleta:estat` | Vue → Phaser | Estat de la ronda i identificador de la taula. Phaser inicia l'animació quan la fase és `girant` i atura la ruleta al número que envia el servidor quan passa a `resultat`. Rep `null` quan el jugador surt de la taula (JAN-09 i RIC-09) |
| `caja:obrir` | Phaser → Vue | En prémer E a prop de la caixa, Vue mostra el panell de recàrrega (MIG-11) |
| `bar:obrir` | Phaser → Vue | En prémer E a la barra del bar, Vue mostra la carta de begudes (`PanelBar.vue`) |
| `bar:beguda` | Vue → Phaser i Vue | `{ id, nombre, producte, icona, propia }` quan el servidor serveix una beguda (`begudaServida`). Phaser ensenya la icona a sobre del jugador i, si ets al bar i no és teva, surt un avís |
| `jugador:corregir-posicio` | Client → Phaser | `{ x, y }` amb la posició vàlida del jugador |
| `zona:actual` | Vue → Phaser | Zona actual del jugador per actualitzar el ressaltat del mapa |
| `zones:ocupacio` | Vue → Phaser | Diccionari amb l'ocupació de cada zona per actualitzar els rètols |
| `zona:entrada` | Vue → Bus | Nom de la zona on entra el jugador |
| `zona:sortida` | Vue → Bus | Nom de la zona d'on surt el jugador |
| `slot:obrir` | Phaser → Vue | Nom de l'escurabutxaques amb què vol interactuar el jugador |
| `controls:bloquear` / `controls:bloquejar` | Vue → Phaser | `true` per bloquejar els controls del jugador i `false` per tornar-los a activar |
| `partida:limit` | Vue → Phaser | D'on no pots sortir perquè tens una partida a mitges (`useBloqueigPartida.js`): `{ joc: 'blackjack' }` (una mà sense acabar: la zona del blackjack), `{ joc: 'ruleta', mesaId }` (apostes d'una ronda sense resoldre: 90 px al voltant de la taula) o `null`. Phaser no et deixa fer el pas que et trauria de la zona |
| `partida:no-pots-sortir` | Phaser → Vue | Has intentat sortir amb la partida a mitges (com a molt un cop cada 2 s). Vue mostra l'avís en ambre «Has d'acabar … per poder sortir». El botó «Sortir» del casino fa el mateix |
| `ruleta:resultatPersonal` | Vue → Phaser | Resultat personal de la ronda per mostrar l'efecte de victòria o derrota |
| `so:reproduir` | Vue → Phaser | Nom del so que s'ha de reproduir, com ara `premi`, `perdua`, `empat`, `barallar`, `fitxes` o `aposta` (RIC-11) |

## Aplicació al casino

Quan un jugador entra al casino, el seu nom i el color seleccionat estan guardats al store de sessió de Pinia.

Quan Phaser acaba de crear l'escena i el personatge, envia l'esdeveniment `preparat`. Vue escolta aquest esdeveniment i respon enviant les dades del jugador amb `perfil:local`.

Phaser rep aquestes dades i actualitza el nom que apareix damunt del personatge amb `setText()`, el color de l'anell dels peus amb `setFillStyle()` i el personatge amb `setTexture()`.

És important esperar que l'escena estigui preparada abans d'enviar les dades, ja que el personatge encara podria no estar creat.

## Efectes de so (RIC-11)

Els efectes de so es carreguen al `preload()` de `CasinoScene.js`.

Quan des de Vue volem reproduir un so, enviem l'esdeveniment `so:reproduir` amb el nom del so. Phaser escolta aquest esdeveniment i reprodueix l'àudio corresponent.

Els sons que es produeixen directament dins de Phaser, com els passos del personatge o el gir de la ruleta, es reprodueixen sense utilitzar el bus.

També hem afegit un botó a `PhaserCanvas.vue` que permet silenciar i tornar a activar els efectes de so mitjançant `game.sound.mute`, sense modificar l'àudio de les videotrucades.

Quan sortim del casino, eliminem el listener de `so:reproduir` amb `off()` per evitar que es quedi actiu.

## Eliminació dels listeners

Quan sortim del casino eliminem els listeners amb `off()` per evitar que es quedin actius.

Hem comprovat que podem sortir del casino i tornar a entrar amb un nom i un color diferents sense que apareguin errors.

Actualment també utilitzem aquest bus per sincronitzar el moviment dels jugadors, actualitzar l'ocupació de les zones, mostrar els indicadors de les videotrucades, obrir els panells de les escurabutxaques i de la caixa i sincronitzar les animacions de la ruleta amb els resultats del servidor.