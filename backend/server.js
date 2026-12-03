// Ponto de entrada: só liga o servidor na porta.
const app = require('./src/app');

const PORT = Number(process.env.PORT || 3000);

app.listen(PORT, () => console.log(`TreinoTrack rodando em http://localhost:${PORT}`));
