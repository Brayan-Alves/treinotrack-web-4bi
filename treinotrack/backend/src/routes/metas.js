const express = require('express');
const db = require('../db');
const { autenticar } = require('../middleware/auth');

const router = express.Router();
router.use(autenticar);

function validar(body) {
  const modalidade_id = Number(body.modalidade_id);
  const mes = body.mes;
  const minutos_alvo = Number(body.minutos_alvo);
  if (!Number.isInteger(modalidade_id) || modalidade_id <= 0) return { erro: 'Escolha a modalidade' };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes || '')) return { erro: 'Mês inválido (use AAAA-MM)' };
  if (!Number.isInteger(minutos_alvo) || minutos_alvo <= 0 || minutos_alvo > 50000) return { erro: 'Meta de minutos inválida' };
  return { modalidade_id, mes, minutos_alvo };
}

// GET /api/metas?mes=AAAA-MM  -> metas com o progresso calculado no SQL
router.get('/', async (req, res) => {
  const mes = /^\d{4}-\d{2}$/.test(req.query.mes || '')
    ? req.query.mes
    : new Date().toISOString().slice(0, 7);

  const [linhas] = await db.query(
    `SELECT me.id, me.modalidade_id, me.mes, me.minutos_alvo, mo.nome AS modalidade,
            COALESCE(SUM(t.duracao_min), 0) AS minutos_feitos
       FROM metas me
       JOIN modalidades mo ON mo.id = me.modalidade_id
       LEFT JOIN treinos t
              ON t.usuario_id = me.usuario_id
             AND t.modalidade_id = me.modalidade_id
             AND DATE_FORMAT(t.data, '%Y-%m') = me.mes
      WHERE me.usuario_id = ? AND me.mes = ?
      GROUP BY me.id
      ORDER BY mo.nome`,
    [req.usuario.id, mes]
  );
  res.json(linhas.map(l => ({ ...l, minutos_feitos: Number(l.minutos_feitos) })));
});

router.post('/', async (req, res) => {
  const d = validar(req.body);
  if (d.erro) return res.status(400).json(d);
  try {
    const [r] = await db.query(
      'INSERT INTO metas (usuario_id, modalidade_id, mes, minutos_alvo) VALUES (?, ?, ?, ?)',
      [req.usuario.id, d.modalidade_id, d.mes, d.minutos_alvo]
    );
    res.status(201).json({ id: r.insertId, ...d });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Você já tem meta dessa modalidade nesse mês' });
    if (e.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ erro: 'Modalidade não existe' });
    throw e;
  }
});

router.put('/:id', async (req, res) => {
  const d = validar(req.body);
  if (d.erro) return res.status(400).json(d);
  try {
    const [r] = await db.query(
      'UPDATE metas SET modalidade_id = ?, mes = ?, minutos_alvo = ? WHERE id = ? AND usuario_id = ?',
      [d.modalidade_id, d.mes, d.minutos_alvo, req.params.id, req.usuario.id]
    );
    if (!r.affectedRows) return res.status(404).json({ erro: 'Meta não encontrada' });
    res.json({ id: Number(req.params.id), ...d });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Você já tem meta dessa modalidade nesse mês' });
    throw e;
  }
});

router.delete('/:id', async (req, res) => {
  const [r] = await db.query('DELETE FROM metas WHERE id = ? AND usuario_id = ?', [req.params.id, req.usuario.id]);
  if (!r.affectedRows) return res.status(404).json({ erro: 'Meta não encontrada' });
  res.status(204).end();
});

module.exports = router;
