// Camada de comunicação com o backend: é o único arquivo que usa fetch.

// Endereço do backend. Funciona abrindo pelo próprio backend (localhost:3000)
// ou pelo Live Server do VS Code, porque o CORS está liberado.
const API_URL = 'http://localhost:3000/api';

async function requisicao(caminho, metodo = 'GET', corpo) {
  const opcoes = { method: metodo };
  if (corpo) {
    opcoes.headers = { 'Content-Type': 'application/json' };
    opcoes.body = JSON.stringify(corpo);
  }

  let resposta;
  try {
    resposta = await fetch(API_URL + caminho, opcoes);
  } catch {
    throw new Error('Não foi possível conectar ao servidor. Ele está rodando?');
  }

  if (resposta.status === 204) return null; // excluído, sem corpo
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.erro || 'Erro ao falar com o servidor');
  return dados;
}

const api = {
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
