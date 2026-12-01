-- Model de dades de CasinoPlaza (JOR-02). Diagrama i decisions a doc/model-er.md.
--
-- IMPORTANT: l'entrypoint de MySQL només executa aquests scripts la PRIMERA vegada,
-- quan el volum db_data és buit. Si canvies aquest fitxer, no es torna a executar:
-- per aplicar-lo cal esborrar el volum (docker compose down -v) i es perden les dades.
--
-- No porta CREATE DATABASE ni USE: l'entrypoint ja l'executa contra MYSQL_DATABASE.

SET NAMES utf8mb4;

-- Persones registrades. Les fitxes (saldo) són fictícies, no hi ha diners reals.
CREATE TABLE usuaris (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nom              VARCHAR(20)  NOT NULL,
  contrasenya_hash VARCHAR(255) NOT NULL,            -- bcrypt (mai la contrasenya)
  foto             VARCHAR(255) NULL,                -- ruta a /uploads/ (JOR-06)
  saldo            INT          NOT NULL DEFAULT 0,  -- fitxes
  ultima_recarrega DATETIME     NULL,                -- caixa diària (MIG-11)
  creat_el         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  -- Amb aquesta col·lació «Anna» i «anna» són el mateix nom (no es poden duplicar).
  UNIQUE KEY uq_usuaris_nom (nom),
  KEY idx_usuaris_saldo (saldo),                     -- rànquing per fitxes (JOR-08)
  CONSTRAINT ck_usuaris_saldo CHECK (saldo >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Una jugada d'un joc. A la ruleta és una ronda compartida (moltes apostes);
-- a l'escurabutxaques és una tirada (una aposta).
CREATE TABLE partides (
  id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  joc       ENUM('ruleta', 'escurabutxaques') NOT NULL,
  resultat  VARCHAR(50)  NOT NULL,                   -- p. ex. '17 vermell'
  jugada_el DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_partides_joc_data (joc, jugada_el)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Què aposta cada usuari en una partida i què guanya (premi = 0 si perd).
CREATE TABLE apostes (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  partida_id INT UNSIGNED NOT NULL,
  usuari_id  INT UNSIGNED NOT NULL,
  tipus      VARCHAR(30)  NOT NULL,                  -- p. ex. 'numero:17', 'vermell'
  quantitat  INT UNSIGNED NOT NULL,                  -- fitxes apostades
  premi      INT UNSIGNED NOT NULL DEFAULT 0,        -- fitxes guanyades
  creada_el  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_apostes_partida (partida_id),
  KEY idx_apostes_usuari (usuari_id, creada_el),
  CONSTRAINT fk_apostes_partida FOREIGN KEY (partida_id) REFERENCES partides (id) ON DELETE CASCADE,
  CONSTRAINT fk_apostes_usuari  FOREIGN KEY (usuari_id)  REFERENCES usuaris (id)  ON DELETE CASCADE,
  CONSTRAINT ck_apostes_quantitat CHECK (quantitat > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Cada visita al casino: de l'entrada a la sortida (sortida_el NULL = encara dins).
CREATE TABLE sessions_casino (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuari_id  INT UNSIGNED NOT NULL,
  entrada_el DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sortida_el DATETIME     NULL,
  PRIMARY KEY (id),
  KEY idx_sessions_usuari (usuari_id, entrada_el),
  CONSTRAINT fk_sessions_usuari FOREIGN KEY (usuari_id) REFERENCES usuaris (id) ON DELETE CASCADE,
  CONSTRAINT ck_sessions_temps CHECK (sortida_el IS NULL OR sortida_el >= entrada_el)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Amb qui s'ha coincidit en trucada durant una sessió (resum, JOR-08).
-- Una trucada entre A i B es desa dues vegades: una a la sessió d'A i una a la de B.
CREATE TABLE coincidencies (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sessio_id     INT UNSIGNED NOT NULL,
  amb_usuari_id INT UNSIGNED NOT NULL,
  inici_el      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fi_el         DATETIME     NULL,
  PRIMARY KEY (id),
  KEY idx_coincidencies_sessio (sessio_id),
  KEY idx_coincidencies_usuari (amb_usuari_id),
  CONSTRAINT fk_coincidencies_sessio FOREIGN KEY (sessio_id)     REFERENCES sessions_casino (id) ON DELETE CASCADE,
  CONSTRAINT fk_coincidencies_usuari FOREIGN KEY (amb_usuari_id) REFERENCES usuaris (id)         ON DELETE CASCADE,
  CONSTRAINT ck_coincidencies_temps CHECK (fi_el IS NULL OR fi_el >= inici_el)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
