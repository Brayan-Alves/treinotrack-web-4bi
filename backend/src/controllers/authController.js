// Cadastro e login: devolvem um token JWT que o front manda nas próximas requisições.
const jwt = require('jsonwebtoken');
const Usuario = require('../models/usuarioModel');
const { segredo, expiraEm } = require('../config/jwt');

function responderComToken(res, status, usuario) {
  const token = jwt.sign({ id: usuario.id }, segredo, { expiresIn: expiraEm });
  res.status(status).json({ token, usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email } });
}

async function cadastro(req, res) {
  const { dados, erros } = Usuario.validarCadastro(req.body);
  if (erros.length) return res.status(400).json({ erro: erros.join('; ') });
  if (await Usuario.buscarPorEmail(dados.email)) {
    return res.status(409).json({ erro: 'Este e-mail já está cadastrado' });
  }

  const usuario = await Usuario.criar(dados);
  responderComToken(res, 201, usuario);
}

async function login(req, res) {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const senha = String(req.body?.senha ?? '');

  const usuario = await Usuario.buscarPorEmail(email);
  // Mesma mensagem para e-mail ou senha errados: não entrega quais e-mails existem
  if (!usuario || !(await Usuario.senhaConfere(senha, usuario.senha_hash))) {
    return res.status(401).json({ erro: 'E-mail ou senha inválidos' });
  }

  responderComToken(res, 200, usuario);
}

module.exports = { cadastro, login };
