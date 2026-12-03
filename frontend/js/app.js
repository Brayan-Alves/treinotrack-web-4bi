// Manipulação da tela (DOM) e eventos.
// Este arquivo não usa fetch: quem conversa com o backend é o api.js.

const GRUPOS = ['Peito', 'Costas', 'Ombros', 'Braços', 'Pernas', 'Abdômen', 'Outro'];

let maquinas = [];
let treinos = [];
let treinoEditando = null;          // id do treino que está no formulário (null = novo)
let maquinaEditando = null;         // id da máquina que está no formulário (null = nova)
let selectEsperandoMaquina = null;  // select que abriu o cadastro rápido de máquina

const $ = seletor => document.querySelector(seletor);

// ================= Utilidades =================
// Escapa texto do usuário antes de colocar no HTML (evita XSS)
const esc = texto => String(texto ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const dataBR = data => data.split('-').reverse().join('/');

function diaSemana(data) {
  const dia = new Date(data + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long' });
  return dia[0].toUpperCase() + dia.slice(1); // "Segunda-feira"
}

function hoje() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

let timerMensagem;
function avisar(texto, erro = false) {
  const p = $('#mensagem');
  p.textContent = texto;
  p.classList.toggle('erro', erro);
  clearTimeout(timerMensagem);
  timerMensagem = setTimeout(() => (p.textContent = ''), 5000);
}

// ================= Abas =================
document.querySelectorAll('#menu button').forEach(botao => {
  botao.addEventListener('click', () => {
    document.querySelectorAll('#menu button').forEach(b => {
      b.classList.toggle('ativo', b === botao);
      if (b === botao) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    $('#aba-treinos').hidden = botao.dataset.aba !== 'treinos';
    $('#aba-maquinas').hidden = botao.dataset.aba !== 'maquinas';
  });
});

// ================= Máquinas =================
document.querySelectorAll('select.grupos').forEach(select => {
  select.append(new Option('Escolha...', ''));
  GRUPOS.forEach(g => select.append(new Option(g, g)));
});

async function carregarMaquinas() {
  maquinas = await api.maquinas.listar();
  desenharMaquinas();
  document.querySelectorAll('#exercicios select').forEach(preencherSelectMaquinas);
}

function desenharMaquinas() {
  const tbody = $('#tabela-maquinas');
  if (!maquinas.length) {
    tbody.innerHTML = '<tr><td colspan="3" class="vazio">Nenhuma máquina cadastrada.</td></tr>';
    return;
  }
  tbody.innerHTML = maquinas.map(m => `
    <tr>
      <td>${esc(m.nome)}</td>
      <td>${esc(m.grupo_muscular)}</td>
      <td class="acoes-td">
        <button class="btn fantasma pequeno" data-editar="${m.id}" aria-label="Editar ${esc(m.nome)}">Editar</button>
        <button class="btn perigo pequeno" data-excluir="${m.id}" aria-label="Excluir ${esc(m.nome)}">Excluir</button>
      </td>
    </tr>`).join('');
}

// Opções do select de máquina, separadas por grupo muscular
function preencherSelectMaquinas(select) {
  const escolhida = select.value;
  select.innerHTML = '';
  select.append(new Option('Escolha a máquina...', ''));
  for (const grupo of new Set(maquinas.map(m => m.grupo_muscular))) {
    const optgroup = document.createElement('optgroup');
    optgroup.label = grupo;
    maquinas.filter(m => m.grupo_muscular === grupo).forEach(m => optgroup.append(new Option(m.nome, m.id)));
    select.append(optgroup);
  }
  select.append(new Option('+ Cadastrar nova máquina...', 'nova'));
  select.value = maquinas.some(m => String(m.id) === escolhida) ? escolhida : '';
}

const formMaquina = $('#form-maquina');

formMaquina.addEventListener('submit', async e => {
  e.preventDefault();
  const dados = Object.fromEntries(new FormData(formMaquina));
  try {
    if (maquinaEditando) {
      await api.maquinas.atualizar(maquinaEditando, dados);
      avisar('Máquina atualizada');
    } else {
      await api.maquinas.criar(dados);
      avisar('Máquina cadastrada');
    }
    limparFormMaquina();
    await carregarMaquinas();
    await carregarTreinos(); // o nome pode ter mudado no histórico
  } catch (err) {
    avisar(err.message, true);
  }
});

function limparFormMaquina() {
  maquinaEditando = null;
  formMaquina.reset();
  $('#titulo-maquina').textContent = 'Cadastrar máquina';
  $('#cancelar-maquina').hidden = true;
}
$('#cancelar-maquina').addEventListener('click', limparFormMaquina);

$('#tabela-maquinas').addEventListener('click', async e => {
  const botao = e.target.closest('button');
  if (!botao) return;
  const m = maquinas.find(x => String(x.id) === (botao.dataset.editar || botao.dataset.excluir));

  if (botao.dataset.editar) {
    maquinaEditando = m.id;
    const select = formMaquina.elements.grupo_muscular;
    if (![...select.options].some(o => o.value === m.grupo_muscular)) select.append(new Option(m.grupo_muscular));
    formMaquina.elements.nome.value = m.nome;
    select.value = m.grupo_muscular;
    $('#titulo-maquina').textContent = 'Editar máquina';
    $('#cancelar-maquina').hidden = false;
    formMaquina.elements.nome.focus();
  } else if (confirm(`Excluir a máquina "${m.nome}"?`)) {
    try {
      await api.maquinas.excluir(m.id);
      avisar('Máquina excluída');
      await carregarMaquinas();
    } catch (err) {
      avisar(err.message, true);
    }
  }
});

// ---------- Cadastro rápido (de dentro do treino) ----------
const dialog = $('#dialog-maquina');
const formRapido = $('#form-maquina-rapida');

function abrirCadastroRapido(select) {
  selectEsperandoMaquina = select;
  formRapido.reset();
  $('#dialog-erro').textContent = '';
  dialog.showModal();
}

formRapido.addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const nova = await api.maquinas.criar(Object.fromEntries(new FormData(formRapido)));
    await carregarMaquinas();
    if (selectEsperandoMaquina) selectEsperandoMaquina.value = nova.id;
    dialog.close();
    avisar(`Máquina "${nova.nome}" cadastrada`);
  } catch (err) {
    $('#dialog-erro').textContent = err.message;
  }
});

$('#dialog-cancelar').addEventListener('click', () => dialog.close());

dialog.addEventListener('close', () => {
  selectEsperandoMaquina?.focus(); // devolve o foco para onde o usuário estava
  selectEsperandoMaquina = null;
});

// ================= Treinos =================
const formTreino = $('#form-treino');
const listaExercicios = $('#exercicios');

// Adiciona uma linha "máquina / séries / repetições / carga" no formulário
function adicionarExercicio(ex = {}) {
  const linha = $('#modelo-exercicio').content.firstElementChild.cloneNode(true);
  const select = linha.querySelector('[name=maquina_id]');
  preencherSelectMaquinas(select);
  if (ex.maquina_id) select.value = ex.maquina_id;
  if (ex.series) linha.querySelector('[name=series]').value = ex.series;
  if (ex.repeticoes) linha.querySelector('[name=repeticoes]').value = ex.repeticoes;
  if (ex.carga_kg != null) linha.querySelector('[name=carga_kg]').value = ex.carga_kg;
  listaExercicios.append(linha);
  return linha;
}

$('#add-exercicio').addEventListener('click', () => {
  adicionarExercicio().querySelector('select').focus();
});

listaExercicios.addEventListener('click', e => {
  if (e.target.closest('.remover')) e.target.closest('.exercicio').remove();
});

// Escolheu "+ Cadastrar nova máquina..." no select
listaExercicios.addEventListener('change', e => {
  if (e.target.name === 'maquina_id' && e.target.value === 'nova') {
    e.target.value = '';
    abrirCadastroRapido(e.target);
  }
});

function mostrarDiaSemana() {
  const data = formTreino.elements.data.value;
  $('#dia-semana').textContent = data ? diaSemana(data) : '';
}
formTreino.elements.data.addEventListener('input', mostrarDiaSemana);

function limparFormTreino() {
  treinoEditando = null;
  formTreino.reset();
  formTreino.elements.data.value = hoje();
  mostrarDiaSemana();
  listaExercicios.innerHTML = '';
  adicionarExercicio();
  $('#titulo-treino').textContent = 'Registrar treino';
  $('#cancelar-treino').hidden = true;
}
$('#cancelar-treino').addEventListener('click', limparFormTreino);

formTreino.addEventListener('submit', async e => {
  e.preventDefault();
  const campos = formTreino.elements;
  const dados = {
    data: campos.data.value,
    nome: campos.nome.value,
    observacoes: campos.observacoes.value,
    exercicios: [...listaExercicios.children].map(linha => ({
      maquina_id: linha.querySelector('[name=maquina_id]').value,
      series: linha.querySelector('[name=series]').value,
      repeticoes: linha.querySelector('[name=repeticoes]').value,
      carga_kg: linha.querySelector('[name=carga_kg]').value,
    })),
  };
  try {
    if (treinoEditando) {
      await api.treinos.atualizar(treinoEditando, dados);
      avisar('Treino atualizado');
    } else {
      await api.treinos.criar(dados);
      avisar('Treino registrado');
    }
    limparFormTreino();
    await carregarTreinos();
  } catch (err) {
    avisar(err.message, true);
  }
});

async function carregarTreinos() {
  treinos = await api.treinos.listar();
  const lista = $('#lista-treinos');
  if (!treinos.length) {
    lista.innerHTML = '<p class="card vazio">Nenhum treino registrado ainda.</p>';
    return;
  }
  lista.innerHTML = treinos.map(t => `
    <article class="card treino">
      <div class="treino-topo">
        <div>
          <span class="dia">${diaSemana(t.data)} · ${dataBR(t.data)}</span>
          <h3>${esc(t.nome)}</h3>
        </div>
        <div class="acoes">
          <button class="btn fantasma pequeno" data-editar="${t.id}"
            aria-label="Editar treino ${esc(t.nome)} de ${dataBR(t.data)}">Editar</button>
          <button class="btn perigo pequeno" data-excluir="${t.id}"
            aria-label="Excluir treino ${esc(t.nome)} de ${dataBR(t.data)}">Excluir</button>
        </div>
      </div>
      <table>
        <caption class="sr-only">Máquinas do treino ${esc(t.nome)}</caption>
        <thead>
          <tr><th scope="col">Máquina</th><th scope="col">Séries</th><th scope="col">Repetições</th><th scope="col">Carga</th></tr>
        </thead>
        <tbody>
          ${t.exercicios.map(e => `
            <tr>
              <td>${esc(e.maquina)}</td>
              <td>${e.series}</td>
              <td>${e.repeticoes}</td>
              <td>${e.carga_kg == null ? '—' : e.carga_kg.toLocaleString('pt-BR') + ' kg'}</td>
            </tr>`).join('')}
        </tbody>
      </table>
      ${t.observacoes ? `<p class="obs">${esc(t.observacoes)}</p>` : ''}
    </article>`).join('');
}

function editarTreino(t) {
  treinoEditando = t.id;
  const campos = formTreino.elements;
  campos.data.value = t.data;
  campos.nome.value = t.nome;
  campos.observacoes.value = t.observacoes || '';
  mostrarDiaSemana();
  listaExercicios.innerHTML = '';
  t.exercicios.forEach(ex => adicionarExercicio(ex));
  $('#titulo-treino').textContent = 'Editar treino';
  $('#cancelar-treino').hidden = false;
  formTreino.scrollIntoView({ behavior: 'smooth' });
  campos.data.focus();
}

$('#lista-treinos').addEventListener('click', async e => {
  const botao = e.target.closest('button');
  if (!botao) return;
  const t = treinos.find(x => String(x.id) === (botao.dataset.editar || botao.dataset.excluir));

  if (botao.dataset.editar) {
    editarTreino(t);
  } else if (confirm(`Excluir o treino "${t.nome}" de ${dataBR(t.data)}?`)) {
    try {
      await api.treinos.excluir(t.id);
      avisar('Treino excluído');
      if (treinoEditando === t.id) limparFormTreino();
      await carregarTreinos();
    } catch (err) {
      avisar(err.message, true);
    }
  }
});

// ================= Login =================
const formLogin = $('#form-login');
let modoCadastro = false; // false = Entrar, true = Criar conta

$('#trocar-modo').addEventListener('click', () => {
  modoCadastro = !modoCadastro;
  $('#campo-nome').hidden = !modoCadastro;
  formLogin.elements.nome.required = modoCadastro;
  formLogin.elements.senha.autocomplete = modoCadastro ? 'new-password' : 'current-password';
  $('#titulo-login').textContent = modoCadastro ? 'Criar conta' : 'Entrar';
  $('#btn-login').textContent = modoCadastro ? 'Criar conta' : 'Entrar';
  $('#trocar-modo').textContent = modoCadastro ? 'Já tem conta? Entrar' : 'Não tem conta? Criar conta';
  $('#login-erro').textContent = '';
});

formLogin.addEventListener('submit', async e => {
  e.preventDefault();
  const dados = Object.fromEntries(new FormData(formLogin));
  try {
    if (modoCadastro) await api.auth.cadastro(dados);
    else await api.auth.login(dados);
    formLogin.reset();
    $('#login-erro').textContent = '';
    iniciar();
  } catch (err) {
    $('#login-erro').textContent = err.message;
  }
});

$('#btn-sair').addEventListener('click', () => {
  api.auth.sair();
  iniciar();
});

// ================= Início =================
// Sem login mostra a tela de login; com login carrega os dados do usuário
async function iniciar() {
  const usuario = api.auth.usuarioLogado();
  $('#tela-login').hidden = Boolean(usuario);
  $('#tela-app').hidden = !usuario;

  if (!usuario) {
    formLogin.elements.email.focus();
    return;
  }

  $('#nome-usuario').textContent = usuario.nome;
  $('#mensagem').textContent = '';
  try {
    await carregarMaquinas();
    limparFormMaquina();
    limparFormTreino();
    await carregarTreinos();
  } catch (err) {
    avisar('Não foi possível carregar os dados: ' + err.message, true);
  }
}

iniciar();
