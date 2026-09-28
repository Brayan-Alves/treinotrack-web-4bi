const path = require('path');
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('./db');

if (!process.env.JWT_SECRET) {
  console.error('Defina a variável JWT_SECRET');
  process.exit(1);
}

const app = express();
app.use(express.json());

// API
app.use('/api/auth', require('./routes/auth'));
app.use('/api/modalidades', require('./routes/modalidades'));
app.use('/api/treinos', require('./routes/treinos'));
app.use('/api/metas', require('./routes/metas'));
app.use('/api', require('./routes/painel'));

app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada' }));

// Front-end (HTML/CSS/JS em /public)
app.use(express.static(path.join(__dirname, '..', 'public')));

// Erros não tratados viram 500 com mensagem genérica (o detalhe fica só no log)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido' });
  console.error(err);
  res.status(500).json({ erro: 'Erro interno no servidor' });
});

// Espera o MySQL ficar pronto (útil na primeira subida do Docker)
async function esperarBanco(tentativas = 30) {
  for (let i = 1; i <= tentativas; i++) {
    try {
      await db.query('SELECT 1');
      return;
    } catch {
      console.log(`Aguardando MySQL... (${i}/${tentativas})`);
      await new Promise(r => setTimeout(r, 2000));
    }
  }
  throw new Error('Não foi possível conectar ao MySQL');
}

// Cria o admin inicial com senha em bcrypt, se ainda não existir
async function criarAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').toLowerCase();
  const senha = process.env.ADMIN_PASSWORD;
  if (!email || !senha) return;
  const [existe] = await db.query('SELECT id FROM usuarios WHERE email = ?', [email]);
  if (existe.length) return;
  const hash = await bcrypt.hash(senha, 10);
  await db.query(
    "INSERT INTO usuarios (nome, email, senha_hash, perfil) VALUES ('Administrador', ?, ?, 'ADMIN')",
    [email, hash]
  );
  console.log(`Admin criado: ${email}`);
}

const PORT = Number(process.env.PORT || 3000);

esperarBanco()
  .then(criarAdmin)
  .then(() => app.listen(PORT, () => console.log(`TreinoTrack rodando em http://localhost:${PORT}`)))
  .catch(err => {
    console.error(err.message);
    process.exit(1);
  });
