const express = require('express');
const router = express.Router();

const pedidoController = require('../controllers/pedidoController');
const { exigirLogin } = require('../middlewares/authMiddleware');

// Página para criar um pedido
router.get('/criar-pedido', exigirLogin, pedidoController.formCriar);

// Salvar o pedido
router.post('/criar-pedido', exigirLogin, pedidoController.criar);

module.exports = router;