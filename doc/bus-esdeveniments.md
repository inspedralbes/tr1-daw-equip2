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
| `joc:marge-baix` | Vue → Phaser | Píxels de pantalla que tapa la taula de blackjack per baix (0 si no hi és o si va a sota, al mòbil). La càmera puja el jugador al mig de la part lliure, amb una animació curta |
| `premi:gran` | Vue → Vue | `{ nombre, fichas }` quan algú guanya un premi (escurabutxaques, ruleta). Si és de 500 fitxes o més, surt l'avís (JAN-11) |

## Aplicació al casino

Quan un jugador entra al casino, el seu nom i el color seleccionat estan guardats al store de sessió de Pinia.

Quan Phaser acaba de crear l'escena i el personatge, envia l'esdeveniment `preparat`. Vue escolta aquest esdeveniment i respon enviant les dades del jugador amb `perfil:local`.

Phaser rep aquestes dades i actualitza el nom que apareix damunt del personatge amb `setText()` i el seu color amb `setTint()`.

És important esperar que l'escena estigui preparada abans d'enviar les dades, ja que el personatge encara podria no estar creat.

## Eliminació dels listeners

Quan sortim del casino eliminem els listeners amb `off()` per evitar que es quedin actius.

Hem comprovat que podem sortir del casino i tornar a entrar amb un nom i un color diferents sense que apareguin errors.

Més endavant podrem aprofitar aquest mateix bus per afegir altres esdeveniments, com el moviment dels jugadors o la comunicació amb les diferents zones del casino.