# JOR-10 · Proves de videotrucades

## Objectiu i entorn

Comprovar la malla de dos a sis usuaris i identificar què pot fallar durant la demo.
Proves locals del 13/12/2026 sobre JOR-07, JOR-08 i JOR-09, amb Windows,
Node 24.21.0, Chrome 158 sense interfície i MySQL 8.4 en un projecte temporal de Docker Compose.
**Acceptació pendent** de proves entre equips i de la interfície del casino.

## Metodologia i reproducció

Des de l'arrel del repositori, amb les dependències del servidor i del client instal·lades:

```sh
npm test
node test/jor10-chrome.js
docker compose config -q
docker compose -p jor10proves -f docker-compose.yml -f test/jor10-compose.yml up -d --wait db
node test/jor10-mysql.js
docker compose -p jor10proves -f docker-compose.yml -f test/jor10-compose.yml down
```

Cal permetre les connexions locals. La primera execució en un entorn restringit va esgotar el temps de connexió dels sockets. La mateixa prova amb accés a localhost va passar. Si Chrome és en una altra ruta, cal indicar l'executable a la variable d'entorn `CHROME`. La prova de MySQL necessita Compose amb suport per a `!override`, el fitxer local `.env` del projecte i el port 33971 lliure. La base temporal viu en memòria i utilitza l'esquema del projecte. No cal tocar el volum del casino.

1. **Senyalització.** Clients Socket.IO reals i servidor local amb el gestor de senyalització del projecte. La prova assigna identitats i posicions sintètiques. Comprova membres, missatges, límits i aïllament. Aquest nivell no mesura àudio ni vídeo.
2. **Mitjans.** Una pàgina de Chrome executa una instància de `useSalaVideo` i un socket per usuari, amb càmeres i micròfons sintètics. Els fluxos remots s'assignen a elements de vídeo. El so de sortida del navegador està silenciat. Es compten connexions i informes `inbound-rtp` amb `totalSamplesReceived > 0` i `framesDecoded > 0`. Amb N usuaris calen N × (N − 1) recepcions de cada tipus. La prova verifica recepció inicial, sense valorar la qualitat percebuda ni la continuïtat durant una partida.
3. **Dades.** Sis sessions de prova invoquen el gestor de coincidències per a les quinze parelles. Es consulten les files de MySQL i es demana el resum HTTP autenticat de cada usuari. És una execució independent de Chrome.

## Resultats obtinguts

| ID | Prova | Resultat esperat | Resultat obtingut | Estat |
|---|---|---|---|---|
| V02 | Ruleta, 2 | 2 recepcions per tipus | 2 àudio i 2 vídeo | Correcte |
| V03 | Ruleta, 3 | 6 per tipus | 6 àudio i 6 vídeo | Correcte |
| V04 | Ruleta, 4 | 12 per tipus | 12 àudio i 12 vídeo | Correcte |
| V05 | Ruleta, 5 | 20 per tipus | 20 àudio i 20 vídeo | Correcte |
| V06 | Ruleta, 6 | 30 per tipus | 30 àudio i 30 vídeo, totes directes | Correcte |
| V07 | Setè participant | Rebutjar la unió | Socket.IO retorna SALA_PLENA | Correcte |
| V08 | Sortida de 6 a 5 | Retirar el participant | 5 llistes de 4 remots i 20 recepcions per tipus | Correcte |
| V09 | Blackjack, 2 | Recepció bidireccional | 2 àudio i 2 vídeo | Correcte |
| V10 | Sense càmera | Continuar amb micròfon | Error de càmera injectat i flux només d'àudio | Correcte |
| V11 | Permisos denegats | Poder rebre sense publicar | Denegació simulada, cap flux local i dues pistes remotes d'àudio actives | Correcte |
| V12 | Flux sense micro | Rebre vídeo | Flux sintètic només de vídeo i pista remota activa | Correcte |
| V13 | Dispositiu físic absent o permís denegat al navegador | Comprovar els avisos i les alternatives | S'ha simulat l'API, falta provar dispositius reals | Pendent de validació |
| V14 | Càmera, micro i indicador JOR-09 | Detectar veu amb la càmera apagada i deixar de marcar en silenciar | Detector local actiu, inactiu i actiu en reactivar. Tests sintètics amb dos parlants | Correcte |
| V15 | Foto, vora verda remota i preferències | Mantenir la foto i els controls en canviar de sala | Revisió de codi, sense validació visual del panell | Pendent de validació |
| B01 | Bar a 70 px | Assignar una sala i tancar-la en sortir | 2 recepcions per tipus i sortida del company | Correcte |
| B02 | Dues parelles | Rebutjar tercers i aïllar senyals | ZONA_INVALIDA, oferta aliena descartada i segona parella intacta | Correcte |
| B03 | Distàncies del bar | Entrar a 100 i sortir a 130 px | Tests JOR-07 amb manteniment a 129 px | Correcte |
| F01 | Tall del transport | Avisar els cinc companys i alliberar plaça | Cinc avisos amb l'ID correcte i entrada del substitut | Correcte |
| F02 | MIG-10 a 29 i 31 s | Recuperar abans del límit i caducar després | Rellotge simulat, recuperació i caducitat correctes | Correcte |
| F03 | Tancar pestanya i perdre Internet | Netejar la trucada i recuperar-la si correspon | Falta tall real amb el casino i la sessió completa | Pendent de validació |
| F04 | Reinici del servidor | Evitar participants fantasma i permetre tornar a entrar | Un gestor nou no conserva la sessió. Falta reiniciar el servei durant la trucada | Pendent de validació |
| F05 | Credencials TURN no disponibles | Passar a la configuració STUN | Error injectat, estat senseTurn i connexions directes locals | Correcte |
| F06 | TURN i STUN entre xarxes | Verificar candidats i comparar qualitat | No s'ha demostrat trànsit per relay ni l'ús efectiu del servidor STUN extern | Pendent de validació |
| F07 | Deu entrades cancel·lades | Cap flux o escolta pendent | Alternança de ruleta i blackjack amb sortida immediata, sense flux ni escoltes | Correcte |
| F08 | Oferta fallida després de sortir, abans de la correcció | Cap connexió nova | La segona oferta deixava una connexió antiga | Incorrecte |
| F09 | Repetició de F08 després de la correcció | Cap recurs ni error de la sala anterior | Zero connexions, remots i escoltes pendents | Correcte |
| F10 | Oferta sense descripció | Rebutjar el missatge | DADES_INVALIDES | Correcte |
| D01 | JOR-08, MySQL i resum | 15 parelles i 5 companys per usuari | 30 files tancades i 6 resums HTTP correctes | Correcte |
| D02 | Visita completa al casino | Veure els companys al resum de la interfície | Falta contrastar la pantalla amb les dades d'una partida | Pendent de validació |

## Errors detectats i correccions

En sortir mentre es negociava la primera oferta, una promesa rebutjada podia fer que el bucle continués amb el següent participant. La prova F08 injecta aquest rebuig de manera reproduïble. Ara es comproven l'intent de trucada i la connexió vigent abans de continuar o enviar senyals. En tancar també es retiren els gestors de pistes i candidats ICE. Els missatges del protocol es mantenen iguals.

En la primera versió del banc de proves arribaven paquets d'àudio però el comptador de mostres era zero. Es va corregir la prova perquè reproduís els fluxos en elements de vídeo, com fa el client. Les files V02–V09 corresponen a l'execució posterior.

## Rendiment i limitacions

Amb sis participants hi ha quinze parelles i trenta extrems WebRTC. En una execució, Chrome va indicar 2.875.249 bytes de memòria JavaScript utilitzada amb dos usuaris, 3.464.563 amb sis i 4.014.782 just després de tornar a cinc. Són lectures puntuals de la pàgina compartida. No inclouen tota la memòria dels còdecs ni permeten concloure que hi hagi o no una fuita. Els tests de JOR-09 comproven trenta cicles de neteja simulada. Falta mesurar CPU, memòria total, latència i estabilitat en una sessió llarga amb equips independents.

La suite de Node ha passat 25 proves. Han passat el lint del servidor, Oxlint i ESLint del client i la compilació de producció. Vite avisa d'un paquet superior a 500 kB. Compose ha validat la configuració i MySQL ha arribat a l'estat saludable. El client i el servidor de proves s'han executat a l'amfitrió.

## Conclusions i recomanacions per a la demo

La malla local admet sis participants sintètics. Abans de donar JOR-10 per acceptada:

1. Inicieu el casino amb `docker compose up -d`. Entreu amb comptes diferents i auriculars. Comenceu amb dos equips i afegiu-ne un cada vegada fins a sis. Feu una ronda parlant per torns i una altra amb dues veus. Cada receptor ha de confirmar imatge, so i absència d'eco.
2. Apagueu càmera i micro per separat, denegueu permisos en un perfil nou i comproveu la foto i la vora verda des d'un altre equip. Passeu de ruleta a blackjack i després al bar. Verifiqueu les preferències, les dues parelles i el resum en sortir.
3. Tanqueu una pestanya sense penjar. En un altre equip talleu la xarxa durant 10 s i després durant més de 30 s. Comproveu la recuperació o caducitat, els indicadors de captura i l'absència de duplicats. En un entorn de proves reinicieu només el servidor amb `docker compose restart server` i repetiu l'entrada.
4. Proveu dues xarxes amb TURN configurat. A `chrome://webrtc-internals` identifiqueu el parell seleccionat i confirmeu un candidat `relay` abans d'anotar TURN. Compareu pèrdua de paquets, retard i fotogrames amb una connexió directa. Observeu CPU i memòria al gestor de tasques de Chrome durant quinze minuts i després de sortir de diverses sales.
5. Si no s'ha pogut verificar TURN, prepareu la demo a la mateixa xarxa i conserveu una alternativa amb menys participants.
