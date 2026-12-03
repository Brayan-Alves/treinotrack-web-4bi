// Configuração do token de login (JWT).
// O segredo vem do docker-compose.yml; o valor abaixo é só para rodar no PC sem Docker.
module.exports = {
  segredo: process.env.JWT_SECRET || 'segredo-so-para-desenvolvimento',
  expiraEm: '8h',
};
