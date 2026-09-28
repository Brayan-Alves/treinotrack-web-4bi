const express = require('express');
const db = require('../db');
const { autenticar, somenteAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(autenticar);

// GET /api/modalidades  (qualquer usuário logado)
router.get('/', async (req, res) => {
  const [linhas] = await db.query('SELECT * FROM modalidades ORDER BY nome');
  res.json(linhas);
});

function validar(body) {
  const nome = (body.nome || '').trim();
  if (nome.length < 2) return { erro: 'Nome da modalidade é obrigatório' };
  return { nome, usa_distancia: !!body.usa_distancia };
}

// POST /api/modalidades  (ADMIN)
router.post('/', somenteAdmin, async (req, res) => {
  const dados = validar(req.body);
  if (dados.erro) return res.status(400).json(dados);
  try {
    const [r] = await db.query(
      'INSERT INTO modalidades (nome, usa_distancia) VALUES (?, ?)',
      [dados.nome, dados.usa_distancia]
    );
    res.status(201).json({ id: r.insertId, ...dados });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Modalidade já existe' });
    throw e;
  }
});

// PUT /api/modalidades/:id  (ADMIN)
router.put('/:id', somenteAdmin, async (req, res) => {
  const dados = validar(req.body);
  if (dados.erro) return res.status(400).json(dados);
  try {
    const [r] = await db.query(
      'UPDATE modalidades SET nome = ?, usa_distancia = ? WHERE id = ?',
      [dados.nome, dados.usa_distancia, req.params.id]
    );
    if (!r.affectedRows) return res.status(404).json({ erro: 'Modalidade não encontrada' });
    res.json({ id: Number(req.params.id), ...dados });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Modalidade já existe' });
    throw e;
  }
});

// DELETE /api/modalidades/:id  (ADMIN)
router.delete('/:id', somenteAdmin, async (req, res) => {
  try {
    const [r] = await db.query('DELETE FROM modalidades WHERE id = ?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ erro: 'Modalidade não encontrada' });
    res.status(204).end();
  } catch (e) {
    if (e.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ erro: 'Existem treinos ou metas com essa modalidade' });
    }
    throw e;
  }
});

module.exports = router;
