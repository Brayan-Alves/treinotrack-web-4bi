// Regras e consultas da entidade Treino (e das máquinas usadas nele).
// Não sabe nada de HTTP (req/res).
const db = require('../config/database');

// Máquinas de um treino, já com o nome de cada máquina
const SQL_EXERCICIOS = `
  SELECT e.*, m.nome AS maquina, m.grupo_muscular
  FROM exercicios e
  JOIN maquinas m ON m.id = e.maquina_id`;

// Aceita só datas AAAA-MM-DD que existem (barra 2026-02-31, por exemplo)
function dataValida(data) {
  return /^\d{4}-\d{2}-\d{2}$/.test(data) && !isNaN(new Date(data)) &&
    new Date(data).toISOString().startsWith(data);
}

// Grava o treino e as máquinas juntos numa transação:
// se alguma parte falhar, nada fica salvo pela metade.
// Devolve o id do treino, ou null se for edição de um treino que não existe (ou é de outro usuário).
async function salvar(dados, usuarioId, id = null) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    if (id) {
      const [r] = await conn.query(
        'UPDATE treinos SET data = ?, nome = ?, observacoes = ? WHERE id = ? AND usuario_id = ?',
        [dados.data, dados.nome, dados.observacoes, id, usuarioId]);
      if (r.affectedRows === 0) {
        await conn.rollback();
        return null;
      }
      await conn.query('DELETE FROM exercicios WHERE treino_id = ?', [id]);
    } else {
      const [r] = await conn.query('INSERT INTO treinos (usuario_id, data, nome, observacoes) VALUES (?, ?, ?, ?)',
        [usuarioId, dados.data, dados.nome, dados.observacoes]);
      id = r.insertId;
    }

    for (const e of dados.exercicios) {
      await conn.query(
        'INSERT INTO exercicios (treino_id, maquina_id, series, repeticoes, carga_kg) VALUES (?, ?, ?, ?, ?)',
        [id, e.maquina_id, e.series, e.repeticoes, e.carga_kg]);
    }

    await conn.commit();
    return id;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

const Treino = {
  // Confere o treino e cada máquina da lista; devolve os valores limpos e a lista de erros
  validar(body = {}) {
    const dados = {
      data: String(body.data ?? ''),
      nome: String(body.nome ?? '').trim(),
      observacoes: String(body.observacoes ?? '').trim() || null,
      exercicios: [],
    };
    const erros = [];

    if (!dataValida(dados.data)) erros.push('Data inválida');
    if (!dados.nome || dados.nome.length > 50) erros.push('Informe o treino do dia (ex.: Peito), até 50 caracteres');
    if (dados.observacoes && dados.observacoes.length > 255) erros.push('Observações com no máximo 255 caracteres');

    const lista = Array.isArray(body.exercicios) ? body.exercicios : [];
    if (lista.length === 0) erros.push('Adicione pelo menos uma máquina ao treino');

    lista.forEach((e, i) => {
      const ex = {
        maquina_id: Number(e?.maquina_id),
        series: Number(e?.series),
        repeticoes: Number(e?.repeticoes),
        carga_kg: e?.carga_kg === '' || e?.carga_kg == null ? null : Number(e.carga_kg),
      };
      const linha = `Máquina ${i + 1}:`;
      if (!Number.isInteger(ex.maquina_id) || ex.maquina_id <= 0) erros.push(`${linha} escolha a máquina`);
      if (!Number.isInteger(ex.series) || ex.series < 1 || ex.series > 20) erros.push(`${linha} séries de 1 a 20`);
      if (!Number.isInteger(ex.repeticoes) || ex.repeticoes < 1 || ex.repeticoes > 100) {
        erros.push(`${linha} repetições de 1 a 100`);
      }
      if (ex.carga_kg !== null && !(ex.carga_kg >= 0 && ex.carga_kg <= 1000)) erros.push(`${linha} carga de 0 a 1000 kg`);
      dados.exercicios.push(ex);
    });

    return { dados, erros };
  },

  // true se todas as máquinas da lista existem no banco
  async maquinasExistem(ids) {
    const unicos = [...new Set(ids)];
    const [linhas] = await db.query('SELECT COUNT(*) AS total FROM maquinas WHERE id IN (?)', [unicos]);
    return linhas[0].total === unicos.length;
  },

  // Treinos do usuário (mais recentes primeiro), cada um com a lista de máquinas
  async listar(usuarioId) {
    const [treinos] = await db.query(
      'SELECT * FROM treinos WHERE usuario_id = ? ORDER BY data DESC, id DESC', [usuarioId]);
    const [exercicios] = await db.query(
      `${SQL_EXERCICIOS} JOIN treinos t ON t.id = e.treino_id WHERE t.usuario_id = ? ORDER BY e.id`, [usuarioId]);
    for (const t of treinos) t.exercicios = exercicios.filter(e => e.treino_id === t.id);
    return treinos;
  },

  // null se o treino não existe ou é de outro usuário
  async buscarPorId(id, usuarioId) {
    const [treinos] = await db.query('SELECT * FROM treinos WHERE id = ? AND usuario_id = ?', [id, usuarioId]);
    if (treinos.length === 0) return null;
    const [exercicios] = await db.query(`${SQL_EXERCICIOS} WHERE e.treino_id = ? ORDER BY e.id`, [id]);
    return { ...treinos[0], exercicios };
  },

  async criar(dados, usuarioId) {
    const id = await salvar(dados, usuarioId);
    return Treino.buscarPorId(id, usuarioId);
  },

  // Devolve o treino atualizado, ou null se não existe (ou é de outro usuário)
  async atualizar(id, dados, usuarioId) {
    const salvo = await salvar(dados, usuarioId, id);
    return salvo ? Treino.buscarPorId(id, usuarioId) : null;
  },

  // As máquinas do treino saem junto (ON DELETE CASCADE no banco)
  async excluir(id, usuarioId) {
    const [r] = await db.query('DELETE FROM treinos WHERE id = ? AND usuario_id = ?', [id, usuarioId]);
    return r.affectedRows > 0;
  },
};

module.exports = Treino;
