const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');
const { exigirLogin } = require('../middlewares/authMiddleware');

// Página de login
router.get('/login', authController.formLogin);

// Enviar dados do login
router.post('/login', authController.login);

// Página de cadastro
router.get('/cadastro', authController.formCadastro);

// Enviar dados do cadastro
router.post('/cadastro', authController.cadastrar);

// Página de perfil (só para quem está logado)
router.get('/perfil', exigirLogin, authController.formPerfil);

// Salvar alterações do perfil
router.post('/perfil', exigirLogin, authController.atualizarPerfil);

// Excluir a conta e os dados associados
router.post('/perfil/excluir', exigirLogin, authController.excluirConta);

// Encerrar sessão
router.post('/logout', authController.logout);

module.exports = router;