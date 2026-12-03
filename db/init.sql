-- TreinoTrack - estrutura do banco
-- O MySQL roda este arquivo sozinho na primeira vez que o container sobe.

SET NAMES utf8mb4;

-- Usuários (a senha fica guardada só como hash do bcrypt)
CREATE TABLE IF NOT EXISTS usuarios (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nome        VARCHAR(100) NOT NULL,
  email       VARCHAR(150) NOT NULL UNIQUE,
  senha_hash  VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Máquinas da academia, compartilhadas por todos (o usuário cadastra as que ainda não existem)
CREATE TABLE IF NOT EXISTS maquinas (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  nome            VARCHAR(100) NOT NULL UNIQUE,
  grupo_muscular  VARCHAR(30)  NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Um treino = um dia na academia (ex.: segunda-feira, treino de Peito). Cada usuário vê só os seus.
CREATE TABLE IF NOT EXISTS treinos (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id   INT         NOT NULL,
  data         DATE        NOT NULL,
  nome         VARCHAR(50) NOT NULL,
  observacoes  VARCHAR(255) NULL,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Cada máquina usada no treino, com séries, repetições e carga
CREATE TABLE IF NOT EXISTS exercicios (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  treino_id   INT NOT NULL,
  maquina_id  INT NOT NULL,
  series      INT NOT NULL,
  repeticoes  INT NOT NULL,
  carga_kg    DECIMAL(6,2) NULL,
  FOREIGN KEY (treino_id)  REFERENCES treinos(id)  ON DELETE CASCADE,
  FOREIGN KEY (maquina_id) REFERENCES maquinas(id) ON DELETE RESTRICT,
  CHECK (series > 0),
  CHECK (repeticoes > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Algumas máquinas para começar
INSERT IGNORE INTO maquinas (nome, grupo_muscular) VALUES
  ('Supino reto',           'Peito'),
  ('Supino inclinado',      'Peito'),
  ('Peck deck (voador)',    'Peito'),
  ('Crossover',             'Peito'),
  ('Puxada alta',           'Costas'),
  ('Remada baixa',          'Costas'),
  ('Desenvolvimento',       'Ombros'),
  ('Elevação lateral',      'Ombros'),
  ('Rosca Scott',           'Braços'),
  ('Tríceps na polia',      'Braços'),
  ('Leg press 45°',         'Pernas'),
  ('Cadeira extensora',     'Pernas'),
  ('Mesa flexora',          'Pernas'),
  ('Cadeira abdutora',      'Pernas'),
  ('Abdominal na máquina',  'Abdômen');
