-- TreinoTrack - estrutura do banco
-- Executado automaticamente pelo MySQL na primeira vez que o container sobe.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS usuarios (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nome        VARCHAR(100) NOT NULL,
  email       VARCHAR(150) NOT NULL UNIQUE,
  senha_hash  VARCHAR(100) NOT NULL,
  perfil      ENUM('ADMIN','USER') NOT NULL DEFAULT 'USER',
  criado_em   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Modalidades são gerenciadas pelo ADMIN (corrida, musculação...)
CREATE TABLE IF NOT EXISTS modalidades (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  nome       VARCHAR(60) NOT NULL UNIQUE,
  usa_distancia BOOLEAN NOT NULL DEFAULT FALSE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Cada usuário cadastra os próprios treinos
CREATE TABLE IF NOT EXISTS treinos (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id     INT NOT NULL,
  modalidade_id  INT NOT NULL,
  data           DATE NOT NULL,
  duracao_min    INT NOT NULL,
  distancia_km   DECIMAL(6,2) NULL,
  intensidade    ENUM('LEVE','MODERADA','INTENSA') NOT NULL DEFAULT 'MODERADA',
  observacoes    VARCHAR(255) NULL,
  criado_em      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id)    REFERENCES usuarios(id)    ON DELETE CASCADE,
  FOREIGN KEY (modalidade_id) REFERENCES modalidades(id) ON DELETE RESTRICT,
  CHECK (duracao_min > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Meta mensal de minutos por modalidade
CREATE TABLE IF NOT EXISTS metas (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id     INT NOT NULL,
  modalidade_id  INT NOT NULL,
  mes            CHAR(7) NOT NULL,          -- formato AAAA-MM
  minutos_alvo   INT NOT NULL,
  FOREIGN KEY (usuario_id)    REFERENCES usuarios(id)    ON DELETE CASCADE,
  FOREIGN KEY (modalidade_id) REFERENCES modalidades(id) ON DELETE RESTRICT,
  UNIQUE KEY uk_meta (usuario_id, modalidade_id, mes),
  CHECK (minutos_alvo > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO modalidades (nome, usa_distancia) VALUES
  ('Corrida', TRUE),
  ('Caminhada', TRUE),
  ('Ciclismo', TRUE),
  ('Natação', TRUE),
  ('Musculação', FALSE),
  ('Funcional', FALSE);

-- O usuário ADMIN é criado pela aplicação ao iniciar (senha com bcrypt),
-- usando ADMIN_EMAIL e ADMIN_PASSWORD do docker-compose.yml.
