// ================= Estado =================
const estado = {
  token: localStorage.getItem('token'),
  usuario: JSON.parse(localStorage.getItem('usuario') || 'null'),
  view: 'painel',
  mes: mesLocal(new Date()),
  modalidades: [],
};

const $ = sel => document.querySelector(sel);
const $$ = sel => document.querySelectorAll(sel);

function mesLocal(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function hojeLocal() {
  const d = new Date();
  return `${mesLocal(d)}-${String(d.getDate()).padStart(2, '0')}`;
}
function esc(txt) {
  return String(txt ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function formatarMinutos(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m}min`;
}
function km(n) {
  return `${Number(n).toFixed(1).replace('.', ',')} km`;
}
function formatarData(iso) {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 2500);
}

// ================= API =================
// Toda requisição leva o JWT no header Authorization
async function api(caminho, opcoes = {}) {
  const resp = await fetch(`/api${caminho}`, {
    ...opcoes,
    headers: {
      'Content-Type': 'application/json',
      ...(estado.token ? { Authorization: `Bearer ${estado.token}` } : {}),
    },
    body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
  });

  if (resp.status === 401 && estado.token) {
    sair();
    throw new Error('Sua sessão expirou, faça login de novo');
  }
  if (resp.status === 204) return null;

  const dados = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(dados.erro || 'Algo deu errado');
  return dados;
}

// ================= Autenticação =================
function salvarSessao({ token, usuario }) {
  estado.token = token;
  estado.usuario = usuario;
  localStorage.setItem('token', token);
  localStorage.setItem('usuario', JSON.stringify(usuario));
}

function sair() {
  estado.token = null;
  estado.usuario = null;
  localStorage.removeItem('token');
  localStorage.removeItem('usuario');
  mostrarTela();
}

$$('.tab').forEach(tab => tab.addEventListener('click', () => {
  $$('.tab').forEach(t => t.classList.toggle('ativo', t === tab));
  $('#form-login').classList.toggle('hidden', tab.dataset.aba !== 'login');
  $('#form-cadastro').classList.toggle('hidden', tab.dataset.aba !== 'cadastro');
  $('#auth-erro').textContent = '';
}));

async function enviarAuth(e, rota) {
  e.preventDefault();
  $('#auth-erro').textContent = '';
  const dados = Object.fromEntries(new FormData(e.target));
  try {
    salvarSessao(await api(`/auth/${rota}`, { method: 'POST', body: dados }));
    e.target.reset();
    mostrarTela();
  } catch (err) {
    $('#auth-erro').textContent = err.message;
  }
}
$('#form-login').addEventListener('submit', e => enviarAuth(e, 'login'));
$('#form-cadastro').addEventListener('submit', e => enviarAuth(e, 'cadastro'));
$('#btn-sair').addEventListener('click', sair);

// ================= Navegação =================
function mostrarTela() {
  const logado = !!estado.token;
  $('#tela-auth').classList.toggle('hidden', logado);
  $('#tela-app').classList.toggle('hidden', !logado);
  if (!logado) return;

  $('#nome-usuario').textContent = estado.usuario.nome;
  $$('.so-admin').forEach(el => el.classList.toggle('hidden', estado.usuario.perfil !== 'ADMIN'));
  carregarModalidades().then(() => irPara('painel'));
}

$$('#menu button').forEach(b => b.addEventListener('click', () => irPara(b.dataset.view)));

function irPara(view) {
  estado.view = view;
  $$('#menu button').forEach(b => b.classList.toggle('ativo', b.dataset.view === view));
  $$('.view').forEach(v => v.classList.toggle('hidden', v.id !== `view-${view}`));
  $('.barra-mes').classList.toggle('hidden', view === 'admin');
  atualizarView();
}

function atualizarView() {
  const [a, m] = estado.mes.split('-').map(Number);
  const rotulo = new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  $('#mes-label').textContent = rotulo[0].toUpperCase() + rotulo.slice(1);
  $('#mes-proximo').disabled = estado.mes >= mesLocal(new Date());

  const acoes = { painel: carregarPainel, treinos: carregarTreinos, metas: carregarMetas, admin: carregarAdmin };
  acoes[estado.view]().catch(err => toast(err.message));
}

function mudarMes(delta) {
  const [a, m] = estado.mes.split('-').map(Number);
  estado.mes = mesLocal(new Date(a, m - 1 + delta, 1));
  atualizarView();
}
$('#mes-anterior').addEventListener('click', () => mudarMes(-1));
$('#mes-proximo').addEventListener('click', () => mudarMes(1));

async function carregarModalidades() {
  estado.modalidades = await api('/modalidades');
  $('#filtro-modalidade').innerHTML = '<option value="">Todas as modalidades</option>' +
    estado.modalidades.map(m => `<option value="${m.id}">${esc(m.nome)}</option>`).join('');
}

// ================= Painel =================
async function carregarPainel() {
  const [r, metas] = await Promise.all([
    api(`/resumo?mes=${estado.mes}`),
    api(`/metas?mes=${estado.mes}`),
  ]);

  $('#st-treinos').textContent = r.treinos;
  $('#st-minutos').textContent = formatarMinutos(r.minutos);
  $('#st-km').textContent = km(r.km);
  $('#st-seq').textContent = `${r.sequencia} ${r.sequencia === 1 ? 'dia' : 'dias'}`;

  const max = Math.max(...r.semanas.map(s => s.minutos), 1);
  $('#grafico-semanas').innerHTML = r.semanas.length
    ? r.semanas.map(s => `
        <div class="barra">
          <span class="valor">${s.minutos}</span>
          <div class="coluna" style="height:${(s.minutos / max) * 100}%"></div>
          <span class="rotulo">${formatarData(s.inicio).slice(0, 5)}</span>
        </div>`).join('')
    : '<p class="vazio" style="width:100%">Sem treinos nas últimas 8 semanas</p>';

  $('#lista-modalidades').innerHTML = r.por_modalidade.length
    ? r.por_modalidade.map(p => `
        <div class="linha-mod">
          <strong>${esc(p.modalidade)}</strong>
          <span>${p.treinos}x · ${formatarMinutos(p.minutos)}${p.km ? ` · ${km(p.km)}` : ''}</span>
        </div>`).join('')
    : '<p class="vazio">Nenhum treino neste mês</p>';

  $('#painel-metas').innerHTML = metas.length
    ? metas.map(barraProgresso).join('')
    : '<p class="vazio">Nenhuma meta para este mês. Crie uma na aba Metas.</p>';
}

function barraProgresso(meta) {
  const pct = Math.min(100, Math.round((meta.minutos_feitos / meta.minutos_alvo) * 100));
  return `
    <div class="progresso">
      <div class="topo-prog"><strong>${esc(meta.modalidade)}</strong><span>${formatarMinutos(meta.minutos_feitos)} de ${formatarMinutos(meta.minutos_alvo)} · ${pct}%</span></div>
      <div class="trilho ${pct >= 100 ? 'completo' : ''}"><div style="width:${pct}%"></div></div>
    </div>`;
}

// ================= Treinos (CRUD) =================
$('#filtro-modalidade').addEventListener('change', () => carregarTreinos());
$('#novo-treino').addEventListener('click', () => abrirFormTreino());

async function carregarTreinos() {
  const filtro = $('#filtro-modalidade').value;
  const treinos = await api(`/treinos?mes=${estado.mes}${filtro ? `&modalidade_id=${filtro}` : ''}`);

  $('#tabela-treinos').innerHTML = treinos.length
    ? treinos.map(t => `
        <tr>
          <td>${formatarData(t.data)}</td>
          <td>${esc(t.modalidade)}</td>
          <td>${formatarMinutos(t.duracao_min)}</td>
          <td>${t.distancia_km != null ? km(t.distancia_km) : '—'}</td>
          <td><span class="tag ${t.intensidade}">${t.intensidade.toLowerCase()}</span></td>
          <td class="obs" title="${esc(t.observacoes)}">${esc(t.observacoes) || '—'}</td>
          <td class="acoes-td">
            <button class="icone" data-editar="${t.id}" title="Editar">✎</button>
            <button class="icone del" data-excluir="${t.id}" title="Excluir">🗑</button>
          </td>
        </tr>`).join('')
    : '<tr><td colspan="7" class="vazio">Nenhum treino neste mês. Bora registrar o primeiro?</td></tr>';

  $$('[data-editar]').forEach(b => b.addEventListener('click', async () => {
    abrirFormTreino(await api(`/treinos/${b.dataset.editar}`));
  }));
  $$('[data-excluir]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('Excluir este treino?')) return;
    await api(`/treinos/${b.dataset.excluir}`, { method: 'DELETE' });
    toast('Treino excluído');
    carregarTreinos();
  }));
}

function opcoesModalidade(selecionada) {
  return estado.modalidades.map(m =>
    `<option value="${m.id}" ${m.id === selecionada ? 'selected' : ''}>${esc(m.nome)}</option>`).join('');
}

function abrirFormTreino(t = null) {
  abrirModal({
    titulo: t ? 'Editar treino' : 'Novo treino',
    campos: `
      <div class="linha">
        <label>Data<input type="date" name="data" required max="${hojeLocal()}" value="${t?.data || hojeLocal()}" /></label>
        <label>Modalidade<select name="modalidade_id" required>${opcoesModalidade(t?.modalidade_id)}</select></label>
      </div>
      <div class="linha">
        <label>Duração (min)<input type="number" name="duracao_min" min="1" max="1440" required value="${t?.duracao_min ?? ''}" /></label>
        <label class="campo-distancia">Distância (km)<input type="number" name="distancia_km" min="0" step="0.01" value="${t?.distancia_km ?? ''}" /></label>
      </div>
      <label>Intensidade
        <select name="intensidade">
          ${['LEVE', 'MODERADA', 'INTENSA'].map(i => `<option ${(t?.intensidade || 'MODERADA') === i ? 'selected' : ''} value="${i}">${i[0] + i.slice(1).toLowerCase()}</option>`).join('')}
        </select>
      </label>
      <label>Observações<textarea name="observacoes" rows="2" maxlength="255">${esc(t?.observacoes)}</textarea></label>`,
    aoAbrir: () => {
      // Esconde o campo de distância para modalidades como Musculação
      const sel = $('#modal [name=modalidade_id]');
      const atualizar = () => {
        const mod = estado.modalidades.find(m => m.id === Number(sel.value));
        $('#modal .campo-distancia').classList.toggle('hidden', !mod?.usa_distancia);
        if (!mod?.usa_distancia) $('#modal [name=distancia_km]').value = '';
      };
      sel.addEventListener('change', atualizar);
      atualizar();
    },
    aoSalvar: async dados => {
      await api(t ? `/treinos/${t.id}` : '/treinos', { method: t ? 'PUT' : 'POST', body: dados });
      toast(t ? 'Treino atualizado' : 'Treino registrado 💪');
      estado.mes = dados.data.slice(0, 7);
      atualizarView();
    },
  });
}

// ================= Metas (CRUD) =================
$('#nova-meta').addEventListener('click', () => abrirFormMeta());

async function carregarMetas() {
  const metas = await api(`/metas?mes=${estado.mes}`);
  $('#lista-metas').innerHTML = metas.length
    ? metas.map(m => {
        const pct = Math.min(100, Math.round((m.minutos_feitos / m.minutos_alvo) * 100));
        return `
          <div class="card meta-card">
            <div class="cabecalho-view">
              <h3>${esc(m.modalidade)}</h3>
              <div>
                <button class="icone" data-editar-meta="${m.id}" title="Editar">✎</button>
                <button class="icone del" data-excluir-meta="${m.id}" title="Excluir">🗑</button>
              </div>
            </div>
            <div class="num">${pct}% <small>${formatarMinutos(m.minutos_feitos)} / ${formatarMinutos(m.minutos_alvo)}</small></div>
            <div class="trilho ${pct >= 100 ? 'completo' : ''}"><div style="width:${pct}%"></div></div>
          </div>`;
      }).join('')
    : '<div class="card vazio">Nenhuma meta neste mês.</div>';

  $$('[data-editar-meta]').forEach(b => b.addEventListener('click', () =>
    abrirFormMeta(metas.find(m => m.id === Number(b.dataset.editarMeta)))));
  $$('[data-excluir-meta]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('Excluir esta meta?')) return;
    await api(`/metas/${b.dataset.excluirMeta}`, { method: 'DELETE' });
    toast('Meta excluída');
    carregarMetas();
  }));
}

function abrirFormMeta(m = null) {
  abrirModal({
    titulo: m ? 'Editar meta' : 'Nova meta',
    campos: `
      <label>Modalidade<select name="modalidade_id" required>${opcoesModalidade(m?.modalidade_id)}</select></label>
      <div class="linha">
        <label>Mês<input type="month" name="mes" required value="${m?.mes || estado.mes}" /></label>
        <label>Meta (minutos)<input type="number" name="minutos_alvo" min="1" required value="${m?.minutos_alvo ?? ''}" /></label>
      </div>`,
    aoSalvar: async dados => {
      await api(m ? `/metas/${m.id}` : '/metas', { method: m ? 'PUT' : 'POST', body: dados });
      toast(m ? 'Meta atualizada' : 'Meta criada 🎯');
      estado.mes = dados.mes;
      atualizarView();
    },
  });
}

// ================= Admin =================
$('#nova-modalidade').addEventListener('click', () => abrirFormModalidade());

async function carregarAdmin() {
  await carregarModalidades();
  $('#tabela-modalidades').innerHTML = estado.modalidades.map(m => `
    <tr>
      <td>${esc(m.nome)}</td>
      <td>${m.usa_distancia ? 'Sim' : 'Não'}</td>
      <td class="acoes-td">
        <button class="icone" data-editar-mod="${m.id}" title="Editar">✎</button>
        <button class="icone del" data-excluir-mod="${m.id}" title="Excluir">🗑</button>
      </td>
    </tr>`).join('');

  $$('[data-editar-mod]').forEach(b => b.addEventListener('click', () =>
    abrirFormModalidade(estado.modalidades.find(m => m.id === Number(b.dataset.editarMod)))));
  $$('[data-excluir-mod]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('Excluir esta modalidade?')) return;
    try {
      await api(`/modalidades/${b.dataset.excluirMod}`, { method: 'DELETE' });
      toast('Modalidade excluída');
      carregarAdmin();
    } catch (err) { toast(err.message); }
  }));

  const usuarios = await api('/admin/usuarios');
  $('#tabela-usuarios').innerHTML = usuarios.map(u => `
    <tr>
      <td>${esc(u.nome)}<br><small style="color:var(--suave)">${esc(u.email)}</small></td>
      <td>${u.total_treinos}</td>
      <td><span class="tag ${u.perfil}">${u.perfil}</span></td>
      <td class="acoes-td">
        ${u.id === estado.usuario.id ? '' : `
          <button class="icone" data-perfil="${u.id}" data-atual="${u.perfil}" title="Trocar perfil">⇄</button>
          <button class="icone del" data-excluir-user="${u.id}" title="Excluir">🗑</button>`}
      </td>
    </tr>`).join('');

  $$('[data-perfil]').forEach(b => b.addEventListener('click', async () => {
    const novo = b.dataset.atual === 'ADMIN' ? 'USER' : 'ADMIN';
    await api(`/admin/usuarios/${b.dataset.perfil}/perfil`, { method: 'PUT', body: { perfil: novo } });
    toast(`Perfil alterado para ${novo}`);
    carregarAdmin();
  }));
  $$('[data-excluir-user]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('Excluir este usuário e todos os treinos dele?')) return;
    await api(`/admin/usuarios/${b.dataset.excluirUser}`, { method: 'DELETE' });
    toast('Usuário excluído');
    carregarAdmin();
  }));
}

function abrirFormModalidade(m = null) {
  abrirModal({
    titulo: m ? 'Editar modalidade' : 'Nova modalidade',
    campos: `
      <label>Nome<input type="text" name="nome" required value="${esc(m?.nome)}" /></label>
      <label class="check"><input type="checkbox" name="usa_distancia" ${m?.usa_distancia ? 'checked' : ''} /> Registra distância (km)</label>`,
    aoSalvar: async dados => {
      dados.usa_distancia = dados.usa_distancia === 'on';
      await api(m ? `/modalidades/${m.id}` : '/modalidades', { method: m ? 'PUT' : 'POST', body: dados });
      toast('Modalidade salva');
      carregarAdmin();
    },
  });
}

// ================= Modal genérico =================
let salvarAtual = null;

function abrirModal({ titulo, campos, aoAbrir, aoSalvar }) {
  $('#modal-titulo').textContent = titulo;
  $('#modal-campos').innerHTML = campos;
  $('#modal-erro').textContent = '';
  salvarAtual = aoSalvar;
  $('#modal').showModal();
  aoAbrir?.();
}

$('#modal-cancelar').addEventListener('click', () => $('#modal').close());
$('#modal-form').addEventListener('submit', async e => {
  e.preventDefault();
  const dados = Object.fromEntries(new FormData(e.target));
  try {
    await salvarAtual(dados);
    $('#modal').close();
  } catch (err) {
    $('#modal-erro').textContent = err.message;
  }
});

// ================= Início =================
mostrarTela();
