// Configuração do Express: middlewares, rotas e front-end.
const path = require('path');
const express = require('express');
const cors = require('cors');

const autenticar = require('./middlewares/auth');
const authRoutes = require('./routes/authRoutes');
const maquinaRoutes = require('./routes/maquinaRoutes');
const treinoRoutes = require('./routes/treinoRoutes');

const app = express();

// Middlewares (rodam nesta ordem em toda requisição)
app.use(cors());           // deixa o front aberto em outra porta (ex.: Live Server) chamar a API
app.use(express.json());   // transforma o JSON do corpo em req.body
app.use('/api', (req, res, next) => {
  console.log(`${req.method} ${req.originalUrl}`); // log das chamadas à API
  next();
});

// Rotas da API (máquinas e treinos só com login)
app.use('/api/auth', authRoutes);
app.use('/api/maquinas', autenticar, maquinaRoutes);
app.use('/api/treinos', autenticar, treinoRoutes);
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada' }));

// Front-end: o backend também entrega a pasta frontend
app.use(express.static(path.join(__dirname, '..', '..', 'frontend')));

// Qualquer erro não tratado vira 500 (o detalhe fica só no terminal)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido' });
  console.error(err);
  res.status(500).json({ erro: 'Erro interno no servidor' });
});

module.exports = app;
