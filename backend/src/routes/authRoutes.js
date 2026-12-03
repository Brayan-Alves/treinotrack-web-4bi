// Mapeia os endpoints de /api/auth (públicos: não precisam de token).
const express = require('express');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/cadastro', authController.cadastro);
router.post('/login', authController.login);

module.exports = router;
