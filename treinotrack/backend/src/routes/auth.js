const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { autenticar } = require('../middleware/auth');

const router = express.Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function gerarToken(usuario) {
  return jwt.sign(
    { sub: usuario.id, nome: usuario.nome, perfil: usuario.perfil },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES || '8h' }
  );
}

// POST /api/auth/cadastro  { nome, email, senha }
router.post('/cadastro', async (req, res) => {
  const nome = (req.body.nome || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const senha = req.body.senha || '';

  if (nome.length < 2) return res.status(400).json({ erro: 'Informe seu nome' });
  if (!EMAIL_REGEX.test(email)) return res.status(400).json({ erro: 'E-mail inválido' });
  if (senha.length < 6) return res.status(400).json({ erro: 'A senha precisa ter pelo menos 6 caracteres' });

  const [existe] = await db.query('SELECT id FROM usuarios WHERE email = ?', [email]);
  if (existe.length) return res.status(409).json({ erro: 'E-mail já cadastrado' });

  // bcrypt: só o hash vai para o banco, nunca a senha
  const senhaHash = await bcrypt.hash(senha, 10);
  const [r] = await db.query(
    'INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)',
    [nome, email, senhaHash]
  );

  const usuario = { id: r.insertId, nome, email, perfil: 'USER' };
  res.status(201).json({ token: gerarToken(usuario), usuario });
});

// POST /api/auth/login  { email, senha }
router.post('/login', async (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const senha = req.body.senha || '';

  const [linhas] = await db.query(
    'SELECT id, nome, email, senha_hash, perfil FROM usuarios WHERE email = ?',
    [email]
  );
  const u = linhas[0];

  // Mesma mensagem para e-mail ou senha errados: não entrega quais e-mails existem
  if (!u || !(await bcrypt.compare(senha, u.senha_hash))) {
    return res.status(401).json({ erro: 'E-mail ou senha incorretos' });
  }

  const usuario = { id: u.id, nome: u.nome, email: u.email, perfil: u.perfil };
  res.json({ token: gerarToken(usuario), usuario });
});

// GET /api/auth/me  -> dados do usuário logado
router.get('/me', autenticar, async (req, res) => {
  const [linhas] = await db.query(
    'SELECT id, nome, email, perfil, criado_em FROM usuarios WHERE id = ?',
    [req.usuario.id]
  );
  if (!linhas.length) return res.status(404).json({ erro: 'Usuário não encontrado' });
  res.json(linhas[0]);
});

module.exports = router;
