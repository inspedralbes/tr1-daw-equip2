# Documentació de CasinoPlaza

Índex de la documentació mínima que demana el projecte. Si un punt encara no està fet, s'indica qui el fa i a quina història de Taiga correspon.

| Punt | On és | Estat |
|---|---|---|
| Objectius | [README · Visió](../README.md#visió-proposta-per-al-kick-off) i [pla d'execució · Resum](pla-execucio.md#1-resum) | Fet |
| Arquitectura bàsica: tecnologies utilitzades | [README](../README.md) (Vue 3 + Pinia, Phaser, Node.js + Socket.IO, WebRTC, MySQL i Docker) | Fet en resum. El detall va a `arquitectura.md` |
| Arquitectura bàsica: interrelació entre els components | `arquitectura.md` (diagrama de desplegament amb Docker i integració Vue ↔ Phaser) | Pendent: Hugo i Jordi (kick-off, KO-01) |
| Protocol de comunicació (Socket.IO i senyalització WebRTC) | `protocol.md`. En Miguel ha creat `shared/protocol-v1.md`, encara buit | Pendent: Miguel (MIG-02) i Jordi (JOR-01) |
| Flux d'usuari, esbossos de les pantalles i mapa | `ux.md` | Pendent: Jose Andres i Ricardo (kick-off, KO-01) |
| Com es crea l'entorn de desenvolupament | [README · Desenvolupament en local](../README.md#desenvolupament-en-local-docker) | Fet |
| Com es desplega l'aplicació a producció | [desplegament.md](desplegament.md) | En curs: el servidor, l'HTTPS (Nginx + Let's Encrypt), el tallafocs i els fitxers de producció ja estan fets. Falta desplegar l'aplicació (Hugo: HUG-06 a HUG-08) |
| Forma de treballar: GitFlow, commits, pull requests i revisions | [CONTRIBUTING.md](../CONTRIBUTING.md) | Fet |
| Endpoints de l'API del backend: rutes, JSON de petició i de resposta, codis d'estat | `api.md` | Pendent: es documenta a mesura que es fan (Miguel i Jordi) |
| Aplicació Android | — | No n'hi ha |
| Pla d'execució: calendari, repartiment, riscos, Definition of Done i rúbrica | [pla-execucio.md](pla-execucio.md) | Fet |
| Product Backlog per sprint | [backlog.md](backlog.md) i [Taiga](https://tree.taiga.io/project/a25jormenlaz-debug-daw1pj12/) | Fet |
