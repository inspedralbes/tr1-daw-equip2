-- Dades de prova NOMÉS per a desenvolupament (JOR-02).
-- Totes les contrasenyes d'aquests usuaris són: Prova1234
--
-- Hugo (HUG-06): a producció cal muntar només 01-esquema.sql, no aquest fitxer.

SET NAMES utf8mb4;

INSERT INTO usuaris (id, nom, contrasenya_hash, saldo, ultima_recarrega) VALUES
  (1, 'anna',  '$2b$10$ejYvYih/W2sPv811Q0apJeZ8TQ.8DdwC7Este1AaOQF9fHuTNb6Oe', 1500, NOW() - INTERVAL 2 HOUR),    -- recàrrega no disponible encara
  (2, 'biel',  '$2b$10$ejYvYih/W2sPv811Q0apJeZ8TQ.8DdwC7Este1AaOQF9fHuTNb6Oe',  800, NOW() - INTERVAL 25 HOUR),   -- ja pot recollir la recàrrega
  (3, 'clara', '$2b$10$ejYvYih/W2sPv811Q0apJeZ8TQ.8DdwC7Este1AaOQF9fHuTNb6Oe', 3200, NULL),                       -- no n'ha recollit mai
  (4, 'dani',  '$2b$10$ejYvYih/W2sPv811Q0apJeZ8TQ.8DdwC7Este1AaOQF9fHuTNb6Oe',   50, NOW() - INTERVAL 30 HOUR),
  (5, 'eva',   '$2b$10$ejYvYih/W2sPv811Q0apJeZ8TQ.8DdwC7Este1AaOQF9fHuTNb6Oe',    0, NOW() - INTERVAL 48 HOUR);   -- sense fitxes

INSERT INTO partides (id, joc, resultat, jugada_el) VALUES
  (1, 'ruleta',          '17 negre',  NOW() - INTERVAL 3 HOUR),
  (2, 'ruleta',          '32 vermell', NOW() - INTERVAL 150 MINUTE),
  (3, 'escurabutxaques', '7-7-7',     NOW() - INTERVAL 2 HOUR);

INSERT INTO apostes (partida_id, usuari_id, tipus, quantitat, premi) VALUES
  (1, 1, 'numero:17', 100, 3600),
  (1, 2, 'vermell',   200,    0),
  (1, 3, 'parell',    500,    0),
  (2, 1, 'vermell',   300,  600),
  (2, 4, 'numero:5',   50,    0),
  (3, 3, 'tirada',     20,  400);

INSERT INTO sessions_casino (id, usuari_id, entrada_el, sortida_el) VALUES
  (1, 1, NOW() - INTERVAL 4 HOUR, NOW() - INTERVAL 2 HOUR),
  (2, 2, NOW() - INTERVAL 4 HOUR, NOW() - INTERVAL 150 MINUTE),
  (3, 3, NOW() - INTERVAL 1 HOUR, NULL);                  -- encara dins

INSERT INTO coincidencies (sessio_id, amb_usuari_id, inici_el, fi_el) VALUES
  (1, 2, NOW() - INTERVAL 230 MINUTE, NOW() - INTERVAL 200 MINUTE),
  (2, 1, NOW() - INTERVAL 230 MINUTE, NOW() - INTERVAL 200 MINUTE);
