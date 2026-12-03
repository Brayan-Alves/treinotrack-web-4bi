// Recebe a requisição, usa o model e decide o status HTTP da resposta.
// Não tem SQL aqui: quem fala com o banco é o model.
const Maquina = require('../models/maquinaModel');

// Lê o :id da URL; devolve null se não for um número inteiro positivo
function lerId(req) {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function listar(req, res) {
  res.json(await Maquina.listar());
}

async function buscarPorId(req, res) {
  const id = lerId(req);
  if (!id) return res.status(400).json({ erro: 'ID inválido' });

  const maquina = await Maquina.buscarPorId(id);
  if (!maquina) return res.status(404).json({ erro: 'Máquina não encontrada' });
  res.json(maquina);
}

async function criar(req, res) {
  const { dados, erros } = Maquina.validar(req.body);
  if (erros.length) return res.status(400).json({ erro: erros.join('; ') });
  if (await Maquina.nomeRepetido(dados.nome)) {
    return res.status(409).json({ erro: 'Essa máquina já está cadastrada' });
  }

  res.status(201).json(await Maquina.criar(dados));
}

async function atualizar(req, res) {
  const id = lerId(req);
  if (!id) return res.status(400).json({ erro: 'ID inválido' });

  const { dados, erros } = Maquina.validar(req.body);
  if (erros.length) return res.status(400).json({ erro: erros.join('; ') });
  if (await Maquina.nomeRepetido(dados.nome, id)) {
    return res.status(409).json({ erro: 'Já existe outra máquina com esse nome' });
  }

  const maquina = await Maquina.atualizar(id, dados);
  if (!maquina) return res.status(404).json({ erro: 'Máquina não encontrada' });
  res.json(maquina);
}

async function excluir(req, res) {
  const id = lerId(req);
  if (!id) return res.status(400).json({ erro: 'ID inválido' });

  if (await Maquina.usadaEmTreino(id)) {
    return res.status(409).json({ erro: 'Essa máquina já foi usada em treinos e não pode ser excluída' });
  }
  if (!(await Maquina.excluir(id))) return res.status(404).json({ erro: 'Máquina não encontrada' });
  res.status(204).end();
}

module.exports = { listar, buscarPorId, criar, atualizar, excluir };
