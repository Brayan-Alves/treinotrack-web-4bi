// Regras e consultas da entidade Usuário. Não sabe nada de HTTP (req/res).
const bcrypt = require('bcryptjs');
const db = require('../config/database');

const Usuario = {
  validarCadastro(body = {}) {
    const dados = {
      nome: String(body.nome ?? '').trim(),
      email: String(body.email ?? '').trim().toLowerCase(),
      senha: String(body.senha ?? ''),
    };
    const erros = [];
    if (dados.nome.length < 2 || dados.nome.length > 100) erros.push('O nome deve ter entre 2 e 100 caracteres');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.email) || dados.email.length > 150) erros.push('E-mail inválido');
    if (dados.senha.length < 6 || dados.senha.length > 72) erros.push('A senha deve ter entre 6 e 72 caracteres');
    return { dados, erros };
  },

  async buscarPorEmail(email) {
    const [linhas] = await db.query('SELECT * FROM usuarios WHERE email = ?', [email]);
    return linhas[0] || null;
  },

  // Guarda só o hash da senha (bcrypt), nunca a senha
  async criar(dados) {
    const senhaHash = await bcrypt.hash(dados.senha, 10);
    const [r] = await db.query('INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)',
      [dados.nome, dados.email, senhaHash]);
    return { id: r.insertId, nome: dados.nome, email: dados.email };
  },

  // Compara a senha digitada com o hash salvo no banco
  senhaConfere(senha, senhaHash) {
    return bcrypt.compare(senha, senhaHash);
  },
};

module.exports = Usuario;
