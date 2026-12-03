-- TreinoTrack - treinos de exemplo (opcional, para a apresentação)
-- Rodar com o banco no ar (funciona no PowerShell e no bash):
--   docker cp db/seed.sql treinotrack-db:/seed.sql
--   docker exec treinotrack-db sh -c "mysql -utreino -ptreino123 --default-character-set=utf8mb4 treinotrack < /seed.sql"

SET NAMES utf8mb4;

INSERT INTO treinos (data, nome, observacoes) VALUES
  ('2026-11-30', 'Peito e tríceps', 'Aumentei a carga no supino'),
  ('2026-12-01', 'Costas e bíceps', NULL),
  ('2026-12-02', 'Pernas',          'Leg press pesado hoje');

-- (treino, máquina, séries, repetições, carga)
INSERT INTO exercicios (treino_id, maquina_id, series, repeticoes, carga_kg)
SELECT t.id, m.id, x.series, x.reps, x.carga
FROM (
            SELECT 'Peito e tríceps' treino, 'Supino reto' maquina, 4 series, 10 reps, 40.0 carga
  UNION ALL SELECT 'Peito e tríceps', 'Peck deck (voador)', 3, 12, 35.0
  UNION ALL SELECT 'Peito e tríceps', 'Tríceps na polia',   3, 12, 20.0
  UNION ALL SELECT 'Costas e bíceps', 'Puxada alta',        4, 10, 45.0
  UNION ALL SELECT 'Costas e bíceps', 'Remada baixa',       3, 12, 40.0
  UNION ALL SELECT 'Costas e bíceps', 'Rosca Scott',        3, 10, 15.0
  UNION ALL SELECT 'Pernas',          'Leg press 45°',      4, 12, 120.0
  UNION ALL SELECT 'Pernas',          'Cadeira extensora',  3, 15, 50.0
  UNION ALL SELECT 'Pernas',          'Mesa flexora',       3, 12, 35.0
) x
JOIN treinos  t ON t.nome = x.treino
JOIN maquinas m ON m.nome = x.maquina;
