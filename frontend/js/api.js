// Camada de comunicação com o backend: é o único arquivo que usa fetch.
// Também guarda o token de login (JWT) no localStorage e manda ele em toda requisição.

// Endereço do backend. Funciona abrindo pelo próprio backend (localhost:3000)
// ou pelo Live Server do VS Code, porque o CORS está liberado.
const API_URL = 'http://localhost:3000/api';

async function requisicao(caminho, metodo = 'GET', corpo) {
  const opcoes = { method: metodo, headers: {} };
  const token = localStorage.getItem('token');
  if (token) opcoes.headers.Authorization = `Bearer ${token}`;
  if (corpo) {
    opcoes.headers['Content-Type'] = 'application/json';
    opcoes.body = JSON.stringify(corpo);
  }

  let resposta;
  try {
    resposta = await fetch(API_URL + caminho, opcoes);
  } catch {
    throw new Error('Não foi possível conectar ao servidor. Ele está rodando?');
  }

  // Token vencido ou inválido: sai da conta e volta para a tela de login
  if (resposta.status === 401 && !caminho.startsWith('/auth/')) {
    api.auth.sair();
    location.reload();
  }

  if (resposta.status === 204) return null; // excluído, sem corpo
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.erro || 'Erro ao falar com o servidor');
  return dados;
}

// Guarda o token e o usuário que o backend devolveu no login/cadastro
function salvarSessao({ token, usuario }) {
  localStorage.setItem('token', token);
  localStorage.setItem('usuario', JSON.stringify(usuario));
  return usuario;
}

const api = {
  auth: {
    login: async dados => salvarSessao(await requisicao('/auth/login', 'POST', dados)),
    cadastro: async dados => salvarSessao(await requisicao('/auth/cadastro', 'POST', dados)),
    sair() {
      localStorage.removeItem('token');
      localStorage.removeItem('usuario');
    },
    // Usuário logado ({ id, nome, email }) ou null
    usuarioLogado() {
      if (!localStorage.getItem('token')) return null;
      try {
        return JSON.parse(localStorage.getItem('usuario'));
      } catch {
        return null;
      }
    },
  },
  maquinas: {
    listar: () => requisicao('/maquinas'),
    criar: dados => requisicao('/maquinas', 'POST', dados),
    atualizar: (id, dados) => requisicao(`/maquinas/${id}`, 'PUT', dados),
    excluir: id => requisicao(`/maquinas/${id}`, 'DELETE'),
  },
  treinos: {
    listar: () => requisicao('/treinos'),
    criar: dados => requisicao('/treinos', 'POST', dados),
    atualizar: (id, dados) => requisicao(`/treinos/${id}`, 'PUT', dados),
    excluir: id => requisicao(`/treinos/${id}`, 'DELETE'),
  },
};
