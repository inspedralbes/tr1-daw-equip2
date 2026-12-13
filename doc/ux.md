# Disseny i experiència d'usuari

> [!NOTE]
> Durant els primers dies del projecte no tenia accés al repositori
> compartit de GitHub. Ja tenia aquesta documentació preparada,
> però quan vaig obtenir l'accés em vaig oblidar de pujar-la.
> Per aquest motiu, s'ha incorporat posteriorment al repositori.

## Flux d'usuari

El flux d'usuari mostra el recorregut que segueix el jugador
des que accedeix a CasinoPlaza fins que surt del casino.

El jugador pot iniciar sessió o registrar-se, accedir al lobby
i entrar al casino. Una vegada dins, es pot moure lliurement
pel mapa i interactuar amb les diferents zones.

```mermaid
flowchart TD
    A[Entrada] --> B{Té un compte?}
    B -->|Sí| C[Iniciar sessió]
    B -->|No| D[Registrar-se]
    D --> C
    C --> E[Lobby]
    E --> F[Casino]
    E --> G[Perfil]
    E --> H[Rànquing]
    G --> E
    H --> E
    F --> I[Ruleta]
    F --> J[Blackjack]
    F --> K[Escurabutxaques]
    F --> L[Bar]
    F --> M[Caixa]
    I --> F
    J --> F
    K --> F
    L --> F
    M --> F
    F --> N[Resum de la visita]
    N --> E
```

## Esbossos de les pantalles

Els esbossos representen el disseny conceptual de les principals
pantalles del casino i la distribució dels seus elements.

### Entrada i registre

![Esbós de la pantalla d'entrada](imatges/esbos-entrada.png)

Pantalla que permet iniciar sessió o crear un compte nou.

### Lobby

![Esbós del lobby](imatges/esbos-lobby.png)

Pantalla des de la qual el jugador pot entrar al casino,
consultar el perfil i veure el rànquing.

### Casino

![Esbós de la pantalla del casino](imatges/esbos-pantalla-casino.png)

Pantalla principal del casino on es mostra el mapa, els jugadors
connectats, el saldo de fitxes i les diferents zones.

### Minijocs

![Esbós dels minijocs](imatges/esbos-minijocs.png)

Els minijocs disposen de panells que permeten fer apostes,
realitzar jugades i consultar els resultats.

### Perfil

![Esbós del perfil](imatges/esbos-perfil.png)

Pantalla que mostra la informació del jugador.

### Resum de la visita

![Esbós del resum](imatges/esbos-resum.png)

Pantalla que mostra els resultats del jugador durant
la seva visita al casino.

## Esbós del mapa i de les zones

El mapa del casino està dividit en diferents zones perquè
els jugadors es puguin moure lliurement i interactuar amb
els minijocs i amb els altres jugadors.

### Esbós conceptual del mapa

![Esbós conceptual del casino](imatges/esbos-casino.png)

Reconstrucció de l'esbós conceptual amb la distribució
de les diferents zones del casino.

### Mapa definitiu

![Mapa definitiu del casino](imatges/mapa-casino-final.png)

Mapa definitiu desenvolupat amb Tiled i integrat a Phaser.

### Distribució de les zones

| Zona | Descripció |
| --- | --- |
| Ruleta | Zona amb dues taules de ruleta on els jugadors poden fer apostes. |
| Blackjack | Zona amb dues taules per jugar al blackjack. |
| Escurabutxaques | Zona amb màquines escurabutxaques amb les quals el jugador pot interactuar. |
| Bar | Zona social on els jugadors poden comunicar-se mitjançant trucades de proximitat. |
| Caixa | Zona on els jugadors poden reclamar la recàrrega diària de fitxes. |
| Passadissos | Espais que permeten desplaçar-se entre les diferents zones del casino. |

La distribució del mapa permet identificar fàcilment les zones
i facilita el moviment dels jugadors pel casino.
