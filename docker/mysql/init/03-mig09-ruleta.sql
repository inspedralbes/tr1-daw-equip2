-- MIG-09: preparar partides per a rondes compartides de ruleta.

ALTER TABLE partides
  MODIFY COLUMN resultat VARCHAR(50) NULL,
  ADD COLUMN mesa_id VARCHAR(30) NULL AFTER joc,
  ADD COLUMN estat ENUM('apostant', 'girant', 'resolta')
    NOT NULL DEFAULT 'resolta' AFTER resultat,
  ADD COLUMN tanca_apostes_el DATETIME NULL AFTER jugada_el,
  ADD COLUMN resolta_el DATETIME NULL AFTER tanca_apostes_el,
  ADD KEY idx_partides_mesa_estat (mesa_id, estat);
