const express = require('express');
const db = require('../db');
const { autenticar, somenteAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(autenticar);

// GET /api/resumo?mes=AAAA-MM  -> números do painel do usuário
router.get('/resumo', async (req, res) => {
  const mes = /^\d{4}-\d{2}$/.test(req.query.mes || '')
    ? req.query.mes
    : new Date().toISOString().slice(0, 7);
  const uid = req.usuario.id;

  const [[totais]] = await db.query(
    `SELECT COUNT(*) AS treinos,
            COALESCE(SUM(duracao_min), 0) AS minutos,
            COALESCE(SUM(distancia_km), 0) AS km,
            COUNT(DISTINCT data) AS dias_ativos
       FROM treinos
      WHERE usuario_id = ? AND DATE_FORMAT(data, '%Y-%m') = ?`,
    [uid, mes]
  );

  const [porModalidade] = await db.query(
    `SELECT m.nome AS modalidade, COUNT(*) AS treinos,
            SUM(t.duracao_min) AS minutos, COALESCE(SUM(t.distancia_km), 0) AS km
       FROM treinos t JOIN modalidades m ON m.id = t.modalidade_id
      WHERE t.usuario_id = ? AND DATE_FORMAT(t.data, '%Y-%m') = ?
      GROUP BY m.id
      ORDER BY minutos DESC`,
    [uid, mes]
  );

  // Minutos por semana nas últimas 8 semanas (para o gráfico)
  const [semanas] = await db.query(
    `SELECT YEARWEEK(data, 3) AS semana, MIN(data) AS inicio, SUM(duracao_min) AS minutos
       FROM treinos
      WHERE usuario_id = ? AND data >= CURDATE() - INTERVAL 8 WEEK
      GROUP BY YEARWEEK(data, 3)
      ORDER BY semana`,
    [uid]
  );

  // Sequência atual: dias seguidos com treino até hoje (ou ontem)
  const [dias] = await db.query(
    'SELECT DISTINCT data FROM treinos WHERE usuario_id = ? ORDER BY data DESC LIMIT 400',
    [uid]
  );
  let sequencia = 0;
  const cursor = new Date();
  const iso = d => d.toISOString().slice(0, 10);
  const datas = new Set(dias.map(d => d.data));
  if (!datas.has(iso(cursor))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (datas.has(iso(cursor))) {
    sequencia++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  res.json({
    mes,
    treinos: Number(totais.treinos),
    minutos: Number(totais.minutos),
    km: Number(totais.km),
    dias_ativos: Number(totais.dias_ativos),
    sequencia,
    por_modalidade: porModalidade.map(p => ({ ...p, minutos: Number(p.minutos), km: Number(p.km) })),
    semanas: semanas.map(s => ({ inicio: s.inicio, minutos: Number(s.minutos) })),
  });
});

// ---- Área do ADMIN ----

// GET /api/admin/usuarios -> todos os usuários com contagem de treinos
router.get('/admin/usuarios', somenteAdmin, async (req, res) => {
  const [linhas] = await db.query(
    `SELECT u.id, u.nome, u.email, u.perfil, u.criado_em,
            COUNT(t.id) AS total_treinos, COALESCE(SUM(t.duracao_min), 0) AS total_minutos
       FROM usuarios u LEFT JOIN treinos t ON t.usuario_id = u.id
      GROUP BY u.id
      ORDER BY u.nome`
  );
  res.json(linhas.map(l => ({ ...l, total_minutos: Number(l.total_minutos) })));
});

// PUT /api/admin/usuarios/:id/perfil { perfil: 'ADMIN' | 'USER' }
router.put('/admin/usuarios/:id/perfil', somenteAdmin, async (req, res) => {
  const perfil = req.body.perfil;
  if (!['ADMIN', 'USER'].includes(perfil)) return res.status(400).json({ erro: 'Perfil inválido' });
  if (Number(req.params.id) === req.usuario.id) return res.status(400).json({ erro: 'Você não pode mudar o próprio perfil' });
  const [r] = await db.query('UPDATE usuarios SET perfil = ? WHERE id = ?', [perfil, req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ erro: 'Usuário não encontrado' });
  res.json({ id: Number(req.params.id), perfil });
});

// DELETE /api/admin/usuarios/:id  (apaga também os treinos e metas, via ON DELETE CASCADE)
router.delete('/admin/usuarios/:id', somenteAdmin, async (req, res) => {
  if (Number(req.params.id) === req.usuario.id) return res.status(400).json({ erro: 'Você não pode excluir a si mesmo' });
  const [r] = await db.query('DELETE FROM usuarios WHERE id = ?', [req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ erro: 'Usuário não encontrado' });
  res.status(204).end();
});

module.exports = router;
