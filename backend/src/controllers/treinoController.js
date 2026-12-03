// Recebe a requisição, usa o model e decide o status HTTP da resposta.
// Não tem SQL aqui: quem fala com o banco é o model.
// req.usuarioId vem do middleware de login: cada um só mexe nos próprios treinos.
const Treino = require('../models/treinoModel');

// Lê o :id da URL; devolve null se não for um número inteiro positivo
function lerId(req) {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function listar(req, res) {
  res.json(await Treino.listar(req.usuarioId));
}

async function buscarPorId(req, res) {
  const id = lerId(req);
  if (!id) return res.status(400).json({ erro: 'ID inválido' });

  const treino = await Treino.buscarPorId(id, req.usuarioId);
  if (!treino) return res.status(404).json({ erro: 'Treino não encontrado' });
  res.json(treino);
}

async function criar(req, res) {
  const { dados, erros } = Treino.validar(req.body);
  if (erros.length) return res.status(400).json({ erro: erros.join('; ') });
  if (!(await Treino.maquinasExistem(dados.exercicios.map(e => e.maquina_id)))) {
    return res.status(400).json({ erro: 'Máquina não encontrada' });
  }

  res.status(201).json(await Treino.criar(dados, req.usuarioId));
}

async function atualizar(req, res) {
  const id = lerId(req);
  if (!id) return res.status(400).json({ erro: 'ID inválido' });

  const { dados, erros } = Treino.validar(req.body);
  if (erros.length) return res.status(400).json({ erro: erros.join('; ') });
  if (!(await Treino.maquinasExistem(dados.exercicios.map(e => e.maquina_id)))) {
    return res.status(400).json({ erro: 'Máquina não encontrada' });
  }

  const treino = await Treino.atualizar(id, dados, req.usuarioId);
  if (!treino) return res.status(404).json({ erro: 'Treino não encontrado' });
  res.json(treino);
}

async function excluir(req, res) {
  const id = lerId(req);
  if (!id) return res.status(400).json({ erro: 'ID inválido' });

  if (!(await Treino.excluir(id, req.usuarioId))) return res.status(404).json({ erro: 'Treino não encontrado' });
  res.status(204).end();
}

module.exports = { listar, buscarPorId, criar, atualizar, excluir };
