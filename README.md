# TreinoTrack

Controle de treinos de academia. A pessoa registra o treino do dia (ex.: **segunda-feira, Peito**),
escolhe as máquinas que usou e anota **séries, repetições e carga** de cada uma. Se a máquina ainda
não existe no sistema, dá pra cadastrar na hora, sem sair do treino.

CRUD completo com **backend em Node.js + Express + MySQL (Docker)** e **frontend em HTML, CSS e JavaScript puro**,
com login usando **JWT** e senhas guardadas com **bcrypt**.

## Funcionalidades

- **Login e cadastro:** cada pessoa tem a própria conta e vê só os próprios treinos
- **Treinos:** registrar, listar (histórico com o dia da semana), editar e excluir
- Cada treino tem várias máquinas, cada uma com séries, repetições e carga (kg)
- **Máquinas:** cadastrar, listar, editar e excluir (são da academia, então todos os usuários veem as mesmas)
- Cadastro rápido de máquina dentro do treino (opção **+ Cadastrar nova máquina...** na lista)
- O sistema não deixa excluir uma máquina que já foi usada em algum treino

## Estrutura

```
treinotrack/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js            # Conexão com o MySQL
│   │   │   └── jwt.js                 # Segredo e validade do token
│   │   ├── controllers/
│   │   │   ├── authController.js      # Cadastro e login (gera o token)
│   │   │   ├── maquinaController.js   # Decide status HTTP e resposta (máquinas)
│   │   │   └── treinoController.js    # Decide status HTTP e resposta (treinos)
│   │   ├── middlewares/
│   │   │   └── auth.js                # Confere o token antes das rotas protegidas
│   │   ├── models/
│   │   │   ├── usuarioModel.js        # Validação, bcrypt e consultas de usuários
│   │   │   ├── maquinaModel.js        # Validação e consultas SQL de máquinas
│   │   │   └── treinoModel.js         # Validação e consultas SQL de treinos
│   │   ├── routes/
│   │   │   ├── authRoutes.js          # Endpoints /api/auth
│   │   │   ├── maquinaRoutes.js       # Endpoints /api/maquinas
│   │   │   └── treinoRoutes.js        # Endpoints /api/treinos
│   │   └── app.js                     # Configuração do Express e middlewares
│   ├── server.js                      # Ponto de entrada (start do servidor)
│   ├── Dockerfile
│   └── package.json
│
├── frontend/
│   ├── css/
│   │   └── styles.css                 # Estilização e layout
│   ├── js/
│   │   ├── api.js                     # Comunicação com o backend (Fetch API + token)
│   │   └── app.js                     # Manipulação do DOM e eventos
│   └── index.html                     # Telas de Login, Treinos e Máquinas
│
├── db/
│   ├── init.sql                       # Cria as tabelas e algumas máquinas
│   └── seed.sql                       # Usuário e treinos de exemplo (opcional)
└── docker-compose.yml                 # Sobe o MySQL e a aplicação
```

## Arquitetura em camadas

```
index.html → js/app.js → js/api.js  ──HTTP + JSON + token──►  server.js → src/app.js → middleware auth → routes → controllers → models → config/database.js → MySQL
```

A requisição nasce no navegador: o `app.js` do frontend reage ao clique e chama o `api.js`, que é o único
arquivo que usa `fetch` e que coloca o token no header. No backend, o `server.js` liga o servidor, o
`src/app.js` aplica os middlewares (CORS, leitura de JSON, log), o middleware `auth.js` confere o token,
a rota escolhe a função do controller, o controller decide o status HTTP, o model valida os dados e
executa o SQL, e o `database.js` fornece a conexão. A resposta faz o caminho inverso até a tela ser atualizada.

| Camada | Arquivo | Sabe | Não sabe |
|---|---|---|---|
| Interface | `index.html` + `styles.css` | estrutura e aparência | de onde vêm os dados |
| Eventos | `js/app.js` | DOM, cliques, formulários | URL da API, fetch, token |
| Comunicação | `js/api.js` | URL, métodos HTTP, token, tratamento de erro | como a tela é desenhada |
| Entrada | `server.js` | porta do servidor | rotas e regras |
| Configuração | `src/app.js` | middlewares, ordem da requisição | SQL |
| Autenticação | `middlewares/auth.js` | conferir o token e achar o usuário | regras dos treinos |
| Rotas | `*Routes.js` | qual função atende cada endpoint | como a função funciona |
| Controller | `*Controller.js` | status HTTP e formato da resposta | SQL e banco |
| Model | `*Model.js` | regras da entidade e consultas | HTTP (req/res) |
| Banco | `database.js` | como conectar | regras de negócio |

## Login (JWT + bcrypt)

1. No cadastro, a senha passa pelo **bcrypt** e o banco guarda só o hash, nunca a senha.
2. No login, o bcrypt compara a senha digitada com o hash. Se bater, o backend devolve um **token JWT**
   (válido por 8h) com o id do usuário.
3. O front guarda o token no `localStorage` e o `api.js` manda ele em toda requisição:
   `Authorization: Bearer <token>`.
4. O middleware `auth.js` confere o token nas rotas de máquinas e treinos. Sem token, ou com token
   vencido ou inválido, a resposta é **401** e o front volta para a tela de login.
5. Os treinos são sempre buscados com `WHERE usuario_id = ?` (o id que veio do token), então ninguém
   vê, edita ou exclui o treino de outra pessoa.

Login errado sempre mostra a mesma mensagem ("E-mail ou senha inválidos"), sem dizer se o e-mail existe.

## Banco de dados

```
usuarios   (id, nome, email, senha_hash)
treinos    (id, usuario_id, data, nome, observacoes)
maquinas   (id, nome, grupo_muscular)
exercicios (id, treino_id, maquina_id, series, repeticoes, carga_kg)
```

- Um usuário tem vários treinos (1:N). Excluir o usuário apaga os treinos dele (`ON DELETE CASCADE`).
- `exercicios` guarda cada máquina usada em um treino: um treino tem várias linhas nela (1:N),
  e é ela que liga treinos e máquinas.
- `ON DELETE CASCADE`: excluir um treino apaga junto as máquinas dele em `exercicios`.
- `ON DELETE RESTRICT`: não deixa excluir uma máquina que aparece em algum treino.
- `UNIQUE` no e-mail do usuário e no nome da máquina: não tem cadastro repetido.
- O dia da semana não é salvo: a tela calcula a partir da data.
- As tabelas são criadas pelo `db/init.sql`, que o MySQL do Docker roda sozinho na primeira vez.

## Endpoints

| Método | Rota | Corpo | Sucesso | Erros |
|---|---|---|---|---|
| POST | `/api/auth/cadastro` | `{ nome, email, senha }` | 201 + token e usuário | 400, 409 e-mail repetido |
| POST | `/api/auth/login` | `{ email, senha }` | 200 + token e usuário | 401 |
| GET | `/api/maquinas` | — | 200 + lista | 401 |
| GET | `/api/maquinas/:id` | — | 200 + máquina | 400 ID inválido, 401, 404 |
| POST | `/api/maquinas` | `{ nome, grupo_muscular }` | 201 + máquina | 400, 401, 409 nome repetido |
| PUT | `/api/maquinas/:id` | `{ nome, grupo_muscular }` | 200 + máquina | 400, 401, 404, 409 |
| DELETE | `/api/maquinas/:id` | — | 204 sem corpo | 400, 401, 404, 409 máquina em uso |
| GET | `/api/treinos` | — | 200 + lista do usuário (com as máquinas) | 401 |
| GET | `/api/treinos/:id` | — | 200 + treino | 400 ID inválido, 401, 404 |
| POST | `/api/treinos` | treino (abaixo) | 201 + treino | 400 validação, 401 |
| PUT | `/api/treinos/:id` | treino (abaixo) | 200 + treino | 400, 401, 404 |
| DELETE | `/api/treinos/:id` | — | 204 sem corpo | 400, 401, 404 |

As rotas de `/api/auth` são públicas; todas as outras precisam do header `Authorization: Bearer <token>`.
Todos os erros seguem o formato `{ "erro": "mensagem" }`.

Exemplo de treino:

```json
{
  "data": "2026-12-07",
  "nome": "Peito",
  "observacoes": "Aumentei a carga no supino",
  "exercicios": [
    { "maquina_id": 1, "series": 4, "repeticoes": 10, "carga_kg": 40 },
    { "maquina_id": 3, "series": 3, "repeticoes": 12, "carga_kg": 35 }
  ]
}
```

**Regras do Usuário:** nome de 2 a 100 caracteres; e-mail válido e único; senha de 6 a 72 caracteres.

**Regras do Treino:** data válida; nome do treino obrigatório (até 50 caracteres); pelo menos uma máquina;
séries de 1 a 20; repetições de 1 a 100; carga opcional, de 0 a 1000 kg.

**Regras da Máquina:** nome obrigatório (2 a 100 caracteres) e grupo muscular obrigatório.

## Fluxo de uma operação: registrar um treino

1. O usuário (já logado) escolhe a data (a tela mostra, por exemplo, "Segunda-feira"), digita "Peito" e
   adiciona as máquinas com séries, repetições e carga (`index.html`).
2. Se a máquina não está na lista, ele escolhe **+ Cadastrar nova máquina...**, preenche nome e grupo,
   e ela já volta selecionada.
3. Ao clicar em **Salvar treino**, o `app.js` lê o formulário e chama `api.treinos.criar(dados)`.
4. O `api.js` faz `fetch` com `POST /api/treinos`, o JSON no corpo e o token no header.
5. O `src/app.js` passa pelo CORS e converte o JSON em `req.body`.
6. O middleware `auth.js` confere o token e coloca o id do usuário em `req.usuarioId`.
7. `treinoRoutes.js` direciona `POST /` para `treinoController.criar`.
8. O controller chama `Treino.validar()`; se houver erros, responde **400**.
9. O model grava o treino (com o `usuario_id`) e as máquinas numa **transação** (se uma parte falhar,
   nada fica salvo pela metade) e devolve o treino criado.
10. O controller responde **201** com o treino.
11. O `app.js` mostra "Treino registrado", limpa o formulário e atualiza o histórico.

## Como rodar

Pré-requisito: Docker Desktop instalado e aberto.

```bash
docker compose up -d --build
```

Abra **http://localhost:3000** e clique em **Criar conta**. O backend também serve o frontend, então
tudo roda com um comando. Se preferir abrir o `frontend/index.html` com o Live Server do VS Code,
funciona igual (o CORS já está liberado), desde que o backend esteja rodando.

Para carregar o **usuário e os treinos de exemplo** (opcional, bom para a apresentação):

```bash
docker cp db/seed.sql treinotrack-db:/seed.sql
docker exec treinotrack-db sh -c "mysql -utreino -ptreino123 --default-character-set=utf8mb4 treinotrack < /seed.sql"
```

Depois é só entrar com **demo@treinotrack.com** e senha **123456**.

- Parar: `docker compose down`
- Apagar o banco e começar do zero: `docker compose down -v`

> Se vocês já tinham rodado uma versão antiga do projeto, rodem `docker compose down -v` antes,
> porque o banco antigo fica salvo no volume e o `init.sql` só roda com o banco vazio.

O MySQL fica na porta **3307** do PC (usuário `treino`, senha `treino123`, banco `treinotrack`),
então dá para abrir no MySQL Workbench ou no DBeaver e mostrar as tabelas (e ver que a senha
salva é só o hash).

O segredo do JWT fica em `JWT_SECRET` no `docker-compose.yml`. Fora de um trabalho de aula, troque
por um valor grande e aleatório.

### Rodar o backend sem Docker (opcional)

Com só o MySQL do compose rodando (`docker compose up -d db`):

```bash
cd backend
npm install
npm run dev     # reinicia sozinho ao salvar
```

## Testando a API sem o frontend

```bash
# 1. Login (copie o "token" da resposta)
curl -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" \
     -d '{"email":"demo@treinotrack.com","senha":"123456"}'

# 2. Use o token nas outras rotas
curl http://localhost:3000/api/treinos -H "Authorization: Bearer SEU_TOKEN"
curl -X POST http://localhost:3000/api/treinos -H "Content-Type: application/json" \
     -H "Authorization: Bearer SEU_TOKEN" \
     -d '{"data":"2026-12-07","nome":"Peito","exercicios":[{"maquina_id":1,"series":4,"repeticoes":10,"carga_kg":40}]}'
```

Também dá para usar Thunder Client (VS Code), Insomnia ou Postman (em **Auth**, escolha **Bearer Token**).

## Acessibilidade

- Todos os campos têm `<label>`; as tabelas têm `caption` e cabeçalhos com `scope`.
- Mensagens de sucesso e erro ficam numa região `aria-live`, lida pelos leitores de tela; erros de login usam `role="alert"`.
- Os botões Editar e Excluir têm rótulo completo, por exemplo "Excluir treino Peito de 07/12/2026".
- Foco visível em todos os controles; a tela de login já abre com o foco no e-mail e, ao fechar o
  cadastro rápido de máquina, o foco volta para a lista.
