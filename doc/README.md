# Documentació de CasinoPlaza

Índex de la documentació mínima que demana el projecte. Si un punt encara no està fet, s'indica qui el fa i a quina història de Taiga correspon.

| Punt | On és | Estat |
|---|---|---|
| Objectius | [README · Visió](../README.md#visió) i [pla d'execució · Resum](pla-execucio.md#1-resum) | Fet |
| Arquitectura bàsica: tecnologies utilitzades | [arquitectura.md · Peces](arquitectura.md#peces) (Vue 3 + Pinia, Phaser, Node.js + Socket.IO, WebRTC, MySQL, coturn i Docker) | Fet |
| Arquitectura bàsica: interrelació entre els components | [arquitectura.md](arquitectura.md): diagrames de producció i de l'entorn local amb Docker, com parlen les peces, dins del client (Vue ↔ Phaser) i del servidor, i el camí fins a producció | Fet (KO-01) |
| Protocol de comunicació (Socket.IO i senyalització WebRTC) | [protocol-v1.md](../shared/protocol-v1.md) i [protocol-webrtc.md](protocol-webrtc.md) | Fet |
| Flux d'usuari, esbossos de les pantalles i mapa | [ux.md](ux.md) | Esbós del mapa i zones fet (Ricardo). Pendent el flux d'usuari i els esbossos de les pantalles (Jose Andres) |
| Com es crea l'entorn de desenvolupament | [README · Desenvolupament en local](../README.md#desenvolupament-en-local-docker) | Fet |
| Com es desplega l'aplicació a producció | [desplegament.md](desplegament.md) | Fet: l'aplicació és a producció amb HTTPS, el TURN i el desplegament automàtic des de `main`. També les còpies de seguretat de la BD (HUG-08) i les capçaleres de seguretat (HUG-09) |
| Forma de treballar: GitFlow, commits, pull requests i revisions | [CONTRIBUTING.md](../CONTRIBUTING.md) | Fet |
| Endpoints de l'API del backend: rutes, JSON de petició i de resposta, codis d'estat | [api.md](api.md) | En curs: `/api/health` i el login (MIG-07) fets. Les rutes noves s'hi afegeixen a mesura que es fan |
| Aplicació Android | — | No n'hi ha |
| Pla d'execució: calendari, repartiment, riscos, Definition of Done i rúbrica | [pla-execucio.md](pla-execucio.md) | Fet |
| Product Backlog per sprint | [backlog.md](backlog.md) i [Taiga](https://tree.taiga.io/project/a25jormenlaz-debug-daw1pj12/) | Fet |
