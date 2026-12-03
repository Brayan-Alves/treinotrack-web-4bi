// Mapeia cada endpoint de /api/maquinas para uma função do controller.
const express = require('express');
const maquinaController = require('../controllers/maquinaController');

const router = express.Router();

router.get('/', maquinaController.listar);
router.get('/:id', maquinaController.buscarPorId);
router.post('/', maquinaController.criar);
router.put('/:id', maquinaController.atualizar);
router.delete('/:id', maquinaController.excluir);

module.exports = router;
