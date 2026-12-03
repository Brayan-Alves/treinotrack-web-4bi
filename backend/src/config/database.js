const mysql = require('mysql2/promise');

// Pool de conexões: reaproveita conexões em vez de abrir uma por requisição
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3307),
  user: process.env.DB_USER || 'treino',
  password: process.env.DB_PASSWORD || 'treino123',
  database: process.env.DB_NAME || 'treinotrack',
  dateStrings: true,     // devolve DATE como 'AAAA-MM-DD'
  decimalNumbers: true,  // devolve DECIMAL como número (40.5) e não texto ("40.50")
});

module.exports = pool;
