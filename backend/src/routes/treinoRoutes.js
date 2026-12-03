// Mapeia cada endpoint de /api/treinos para uma função do controller.
const express = require('express');
const treinoController = require('../controllers/treinoController');

const router = express.Router();

router.get('/', treinoController.listar);
router.get('/:id', treinoController.buscarPorId);
router.post('/', treinoController.criar);
router.put('/:id', treinoController.atualizar);
router.delete('/:id', treinoController.excluir);

module.exports = router;
