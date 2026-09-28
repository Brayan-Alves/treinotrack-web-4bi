# TreinoTrack 🏃

Sistema web de controle de treinos: CRUD completo com login, feito em **Node.js + Express**, **MySQL no Docker**, senhas com **bcrypt** e autenticação com **JWT**.

## Como rodar

Pré-requisito: Docker Desktop instalado e aberto.

```bash
docker compose up -d --build
```

Acesse **http://localhost:3000**

Admin inicial:
- E-mail: `admin@treinotrack.com`
- Senha: `admin123`

Para parar: `docker compose down`
Para apagar também o banco (começar do zero): `docker compose down -v`

> O MySQL fica exposto na porta **3307** do seu PC (usuário `treino`, senha `treino123`, banco `treinotrack`), então dá para abrir no MySQL Workbench ou no DBeaver para mostrar as tabelas.

## Funcionalidades

**Usuário comum**
- Cadastro e login
- CRUD de treinos: data, modalidade, duração, distância, intensidade e observações
- CRUD de metas mensais de minutos por modalidade, com barra de progresso
- Painel do mês: total de treinos, tempo, distância, sequência de dias seguidos, gráfico de minutos por semana e resumo por modalidade
- Navegação entre meses e filtro por modalidade

**Admin**
- Tudo que o usuário faz
- CRUD de modalidades (Corrida, Musculação...)
- Lista de usuários, troca de perfil (USER ⇄ ADMIN) e exclusão

## Banco de dados

```
usuarios (id, nome, email, senha_hash, perfil)
   │ 1:N
   ├── treinos (id, usuario_id, modalidade_id, data, duracao_min, distancia_km, intensidade, observacoes)
   └── metas   (id, usuario_id, modalidade_id, mes, minutos_alvo)

modalidades (id, nome, usa_distancia)  1:N → treinos, metas
```

- `ON DELETE CASCADE`: excluir um usuário apaga os treinos e metas dele
- `ON DELETE RESTRICT`: não deixa excluir modalidade que já tem treino
- `UNIQUE (usuario_id, modalidade_id, mes)`: uma meta por modalidade por mês
- O progresso das metas e o resumo do painel são calculados com `JOIN`, `SUM` e `GROUP BY`

## Segurança

| O quê | Como |
|---|---|
| Senha | Hash com **bcrypt** (custo 10). O banco só guarda o hash, nunca a senha |
| Sessão | **JWT** assinado com `JWT_SECRET`, expira em 8h, enviado no header `Authorization: Bearer <token>` |
| Permissões | Middleware `autenticar` em todas as rotas; `somenteAdmin` nas rotas de admin |
| Dados de outros usuários | Toda consulta de treino/meta filtra por `usuario_id` do token, então ninguém acessa treino alheio |
| SQL Injection | Todas as queries usam parâmetros `?` |
| XSS | Textos são escapados antes de ir para a tela |
| Login | Mesma mensagem para e-mail ou senha errados |

## Rotas da API

| Método | Rota | Acesso |
|---|---|---|
| POST | `/api/auth/cadastro` | público |
| POST | `/api/auth/login` | público |
| GET | `/api/auth/me` | logado |
| GET/POST/PUT/DELETE | `/api/treinos[/:id]` | logado (só os próprios) |
| GET/POST/PUT/DELETE | `/api/metas[/:id]` | logado (só as próprias) |
| GET | `/api/resumo?mes=AAAA-MM` | logado |
| GET | `/api/modalidades` | logado |
| POST/PUT/DELETE | `/api/modalidades[/:id]` | admin |
| GET | `/api/admin/usuarios` | admin |
| PUT | `/api/admin/usuarios/:id/perfil` | admin |
| DELETE | `/api/admin/usuarios/:id` | admin |

## Estrutura

```
treinotrack/
├── docker-compose.yml       # MySQL + aplicação
├── db/init.sql              # cria as tabelas e as modalidades iniciais
└── backend/
    ├── Dockerfile
    ├── package.json
    ├── src/
    │   ├── server.js        # Express, espera o banco e cria o admin
    │   ├── db.js            # pool de conexões MySQL
    │   ├── middleware/auth.js
    │   └── routes/          # auth, treinos, metas, modalidades, painel/admin
    └── public/              # front-end (HTML, CSS, JS puro)
```

## Rodar sem Docker para a aplicação (opcional)

Com o MySQL do compose rodando (`docker compose up -d db`):

```bash
cd backend
npm install
JWT_SECRET=qualquercoisa ADMIN_EMAIL=admin@treinotrack.com ADMIN_PASSWORD=admin123 npm run dev
```

No Windows (PowerShell), defina as variáveis antes com `$env:JWT_SECRET="qualquercoisa"` etc.
