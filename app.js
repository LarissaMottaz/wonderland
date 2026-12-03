
require('dotenv').config();


// Importações
const express = require('express');
const path = require('path');
const session = require('express-session');
const authRoutes = require('./routes/authRoutes');
const pedidoRoutes = require('./routes/pedidoRoutes');
const adminRoutes = require('./routes/adminRoutes');
const rotas = require('./routes/rotas');

const app = express();
const PORTA = process.env.PORT || 3000;

// Configura o EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));


// Permite receber dados dos formulários
app.use(express.urlencoded({ extended: true }));

// Arquivos públicos (CSS, JS e imagens)
app.use(express.static(path.join(__dirname, 'public')));

// Verifica a chave das sessões
if (!process.env.SESSION_SECRET) {
  throw new Error(
    'Configure SESSION_SECRET no arquivo .env'
  );
}

// Configuração das sessões
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 2
  }
}));

// Rotas de autenticação
app.use('/', authRoutes);

// Rotas de pedido
app.use('/', pedidoRoutes); 

// Rotas administrativas protegidas
app.use('/admin', adminRoutes);

// Rotas públicas
app.use('/', rotas);

// Inicia o servidor
app.listen(PORTA, () => {
  console.log(
    'Servidor rodando em http://localhost:' + PORTA
  );
});
