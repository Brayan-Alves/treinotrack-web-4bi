// Regras e consultas da entidade Máquina. Não sabe nada de HTTP (req/res).
const db = require('../config/database');

const Maquina = {
  // Confere os dados recebidos; devolve os valores limpos e a lista de erros
  validar(body = {}) {
    const dados = {
      nome: String(body.nome ?? '').trim(),
      grupo_muscular: String(body.grupo_muscular ?? '').trim(),
    };
    const erros = [];
    if (dados.nome.length < 2 || dados.nome.length > 100) erros.push('O nome deve ter entre 2 e 100 caracteres');
    if (!dados.grupo_muscular || dados.grupo_muscular.length > 30) erros.push('Escolha o grupo muscular');
    return { dados, erros };
  },

  async listar() {
    const [linhas] = await db.query('SELECT * FROM maquinas ORDER BY grupo_muscular, nome');
    return linhas;
  },

  async buscarPorId(id) {
    const [linhas] = await db.query('SELECT * FROM maquinas WHERE id = ?', [id]);
    return linhas[0] || null;
  },

  // true se já existe outra máquina com esse nome
  async nomeRepetido(nome, idIgnorado = 0) {
    const [linhas] = await db.query('SELECT id FROM maquinas WHERE nome = ? AND id <> ?', [nome, idIgnorado]);
    return linhas.length > 0;
  },

  // true se a máquina aparece em algum treino
  async usadaEmTreino(id) {
    const [linhas] = await db.query('SELECT 1 FROM exercicios WHERE maquina_id = ? LIMIT 1', [id]);
    return linhas.length > 0;
  },

  async criar(dados) {
    const [r] = await db.query('INSERT INTO maquinas (nome, grupo_muscular) VALUES (?, ?)',
      [dados.nome, dados.grupo_muscular]);
    return { id: r.insertId, ...dados };
  },

  // Devolve a máquina atualizada, ou null se o id não existe
  async atualizar(id, dados) {
    const [r] = await db.query('UPDATE maquinas SET nome = ?, grupo_muscular = ? WHERE id = ?',
      [dados.nome, dados.grupo_muscular, id]);
    return r.affectedRows > 0 ? { id, ...dados } : null;
  },

  // Devolve true se excluiu, false se o id não existe
  async excluir(id) {
    const [r] = await db.query('DELETE FROM maquinas WHERE id = ?', [id]);
    return r.affectedRows > 0;
  },
};

module.exports = Maquina;
