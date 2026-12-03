-- TreinoTrack - usuário e treinos de exemplo (opcional, para a apresentação)
-- Login: demo@treinotrack.com  /  senha: 123456
-- Rodar com o banco no ar (funciona no PowerShell e no bash):
--   docker cp db/seed.sql treinotrack-db:/seed.sql
--   docker exec treinotrack-db sh -c "mysql -utreino -ptreino123 --default-character-set=utf8mb4 treinotrack < /seed.sql"

SET NAMES utf8mb4;

-- Senha 123456 já em hash bcrypt
INSERT IGNORE INTO usuarios (nome, email, senha_hash) VALUES
  ('Usuário Demo', 'demo@treinotrack.com', '$2b$10$LgwbA2K2jHbhX/RrEFxCmewx3bGuwKrwMWFlPWxDi2rckUEgk0a6G');

SET @demo = (SELECT id FROM usuarios WHERE email = 'demo@treinotrack.com');

INSERT INTO treinos (usuario_id, data, nome, observacoes) VALUES
  (@demo, '2026-11-30', 'Peito e tríceps', 'Aumentei a carga no supino'),
  (@demo, '2026-12-01', 'Costas e bíceps', NULL),
  (@demo, '2026-12-02', 'Pernas',          'Leg press pesado hoje');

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
JOIN treinos  t ON t.nome = x.treino AND t.usuario_id = @demo
JOIN maquinas m ON m.nome = x.maquina;
