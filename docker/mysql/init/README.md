# Inicialització de la base de dades

MySQL executa els fitxers `.sql` d'aquesta carpeta, per ordre alfabètic (p. ex. `01-esquema.sql`, `02-dades-prova.sql`).

Només ho fa **el primer cop**, quan el volum de la base de dades és buit. Si canvieu un script i el voleu tornar a executar, esborreu el volum, i amb ell totes les dades:

```bash
docker compose down -v
docker compose up
```

L'esquema i les dades de prova són la història JOR-02.

**A producció** es munten l'esquema i les migracions (`01-esquema.sql` i `03-mig09-ruleta.sql`), però no `02-dades-prova.sql`: les dades de prova no hi arriben mai. Si afegiu un altre fitxer d'esquema, aviseu en Hugo perquè l'afegeixi a `docker-compose.prod.yml` i l'apliqui al servidor ([doc/desplegament.md](../../../doc/desplegament.md#base-de-dades-a-producció-hug-08)).
