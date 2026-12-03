// Só deixa a requisição seguir se vier um token válido no header
// "Authorization: Bearer <token>". O id do usuário fica em req.usuarioId.
const jwt = require('jsonwebtoken');
const { segredo } = require('../config/jwt');

function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) return res.status(401).json({ erro: 'Faça login para continuar' });

  try {
    req.usuarioId = jwt.verify(token, segredo).id;
    next();
  } catch {
    res.status(401).json({ erro: 'Sessão expirada, faça login de novo' });
  }
}

module.exports = autenticar;
