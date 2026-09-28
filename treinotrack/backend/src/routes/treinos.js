const express = require('express');
const db = require('../db');
const { autenticar } = require('../middleware/auth');

const router = express.Router();
router.use(autenticar);

const INTENSIDADES = ['LEVE', 'MODERADA', 'INTENSA'];

function validar(body) {
  const data = body.data;
  const modalidade_id = Number(body.modalidade_id);
  const duracao_min = Number(body.duracao_min);
  const distancia_km = body.distancia_km === '' || body.distancia_km == null ? null : Number(body.distancia_km);
  const intensidade = body.intensidade || 'MODERADA';
  const observacoes = (body.observacoes || '').trim().slice(0, 255) || null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) return { erro: 'Data inválida' };
  if (data > new Date().toISOString().slice(0, 10)) return { erro: 'Não dá para registrar treino no futuro' };
  if (!Number.isInteger(modalidade_id) || modalidade_id <= 0) return { erro: 'Escolha a modalidade' };
  if (!Number.isInteger(duracao_min) || duracao_min <= 0 || duracao_min > 1440) return { erro: 'Duração deve ser entre 1 e 1440 minutos' };
  if (distancia_km !== null && (isNaN(distancia_km) || distancia_km < 0 || distancia_km > 1000)) return { erro: 'Distância inválida' };
  if (!INTENSIDADES.includes(intensidade)) return { erro: 'Intensidade inválida' };

  return { data, modalidade_id, duracao_min, distancia_km, intensidade, observacoes };
}

// GET /api/treinos?mes=AAAA-MM&modalidade_id=1  -> só os treinos do usuário logado
router.get('/', async (req, res) => {
  const filtros = ['t.usuario_id = ?'];
  const params = [req.usuario.id];

  if (/^\d{4}-\d{2}$/.test(req.query.mes || '')) {
    filtros.push("DATE_FORMAT(t.data, '%Y-%m') = ?");
    params.push(req.query.mes);
  }
  if (req.query.modalidade_id) {
    filtros.push('t.modalidade_id = ?');
    params.push(Number(req.query.modalidade_id));
  }

  const [linhas] = await db.query(
    `SELECT t.*, m.nome AS modalidade, m.usa_distancia
       FROM treinos t
       JOIN modalidades m ON m.id = t.modalidade_id
      WHERE ${filtros.join(' AND ')}
      ORDER BY t.data DESC, t.id DESC`,
    params
  );
  res.json(linhas);
});

// GET /api/treinos/:id
router.get('/:id', async (req, res) => {
  const [linhas] = await db.query(
    'SELECT * FROM treinos WHERE id = ? AND usuario_id = ?',
    [req.params.id, req.usuario.id]
  );
  if (!linhas.length) return res.status(404).json({ erro: 'Treino não encontrado' });
  res.json(linhas[0]);
});

// POST /api/treinos
router.post('/', async (req, res) => {
  const d = validar(req.body);
  if (d.erro) return res.status(400).json(d);
  try {
    const [r] = await db.query(
      `INSERT INTO treinos (usuario_id, modalidade_id, data, duracao_min, distancia_km, intensidade, observacoes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [req.usuario.id, d.modalidade_id, d.data, d.duracao_min, d.distancia_km, d.intensidade, d.observacoes]
    );
    res.status(201).json({ id: r.insertId, ...d });
  } catch (e) {
    if (e.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ erro: 'Modalidade não existe' });
    throw e;
  }
});

// PUT /api/treinos/:id  (só edita se o treino for do usuário logado)
router.put('/:id', async (req, res) => {
  const d = validar(req.body);
  if (d.erro) return res.status(400).json(d);
  try {
    const [r] = await db.query(
      `UPDATE treinos
          SET modalidade_id = ?, data = ?, duracao_min = ?, distancia_km = ?, intensidade = ?, observacoes = ?
        WHERE id = ? AND usuario_id = ?`,
      [d.modalidade_id, d.data, d.duracao_min, d.distancia_km, d.intensidade, d.observacoes, req.params.id, req.usuario.id]
    );
    if (!r.affectedRows) return res.status(404).json({ erro: 'Treino não encontrado' });
    res.json({ id: Number(req.params.id), ...d });
  } catch (e) {
    if (e.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ erro: 'Modalidade não existe' });
    throw e;
  }
});

// DELETE /api/treinos/:id
router.delete('/:id', async (req, res) => {
  const [r] = await db.query(
    'DELETE FROM treinos WHERE id = ? AND usuario_id = ?',
    [req.params.id, req.usuario.id]
  );
  if (!r.affectedRows) return res.status(404).json({ erro: 'Treino não encontrado' });
  res.status(204).end();
});

module.exports = router;
