
const bcrypt = require('bcrypt');
const authModel = require('../models/authModel');

// Exibir formulário de login
exports.formLogin = (req, res) => {
  res.render('login', {
    titulo: 'Login - Wonderland Coffee',
    erro: null,
    sucesso: req.query.contaExcluida === '1'
      ? 'Conta excluída. Você pode entrar com outra conta ou se cadastrar novamente.'
      : null
  });
};

// Realizar login
exports.login = async (req, res, next) => {
  try {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();

    const senha = req.body.senha;

    if (!email || typeof senha !== 'string' || !senha) {
      return res.status(400).render('login', {
        titulo: 'Login - Wonderland Coffee',
        erro: 'Informe seu e-mail e senha.',
        sucesso: null
      });
    }

    const conta = await authModel.buscarPorEmail(email);

    const senhaCorreta = conta
      ? await bcrypt.compare(senha, conta.senha_hash)
      : false;

    if (!conta || !senhaCorreta) {
      return res.status(401).render('login', {
        titulo: 'Login - Wonderland Coffee',
        erro: 'E-mail ou senha incorretos.',
        sucesso: null
      });
    }

    // Tipo de usuário definido pelo banco, não pelo formulário
    const tipo = conta.id_funcionario
      ? 'funcionario'
      : 'cliente';

    // Cria um novo identificador de sessão após o login
    req.session.regenerate(erro => {
      if (erro) return next(erro);

      req.session.usuario = {
        id: conta.id_cadastro,
        nome: conta.nome,
        tipo: tipo
      };

      req.session.save(erro => {
        if (erro) return next(erro);

        if (tipo === 'funcionario') {
          return res.redirect('/admin/produtos');
        }

        return res.redirect('/');
      });
    });

  } catch (erro) {
    next(erro);
  }
};

// Exibir formulário de cadastro
exports.formCadastro = (req, res) => {
  res.render('cadastro', {
    titulo: 'Cadastro - Wonderland Coffee',
    erro: null
  });
};

// Cadastrar cliente
exports.cadastrar = async (req, res, next) => {
  try {
    const nome = String(req.body.nome || '').trim();
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();
    const senha = req.body.senha;

    if (
      !nome ||
      nome.length > 100 ||
      !email ||
      email.length > 150 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof senha !== 'string' ||
      senha.length < 8 ||
      Buffer.byteLength(senha, 'utf8') > 72
    ) {
      return res.status(400).render('cadastro', {
        titulo: 'Cadastro - Wonderland Coffee',
        erro: 'Verifique os dados. A senha deve ter pelo menos 8 caracteres.'
      });
    }

    const senhaHash = await bcrypt.hash(senha, 12);

    await authModel.cadastrarCliente(
      nome,
      email,
      senhaHash
    );

    return res.redirect('/login');

  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') {
      return res.status(409).render('cadastro', {
        titulo: 'Cadastro - Wonderland Coffee',
        erro: 'Este e-mail já está cadastrado.'
      });
    }

    next(erro);
  }
};

// Exibir página de perfil
exports.formPerfil = async (req, res, next) => {
  try {
    const conta = await authModel.buscarPorId(
      req.session.usuario.id
    );

    // Conta não existe mais: encerra a sessão
    if (!conta) {
      return req.session.destroy(() => res.redirect('/login'));
    }

    res.render('perfil', {
      titulo: 'Meu perfil - Wonderland Coffee',
      dados: { nome: conta.nome, email: conta.email },
      erro: null,
      sucesso: req.query.ok === '1'
        ? 'Perfil atualizado com sucesso!'
        : null
    });

  } catch (erro) {
    next(erro);
  }
};

// Salvar alterações do perfil
exports.atualizarPerfil = async (req, res, next) => {
  const nome = String(req.body.nome || '').trim();
  const email = String(req.body.email || '')
    .trim()
    .toLowerCase();
  const senhaAtual = req.body.senhaAtual;
  const novaSenha = req.body.novaSenha;

  // Mostra o perfil de novo com uma mensagem de erro,
  // mantendo o que a pessoa digitou
  const mostrarErro = (status, mensagem) =>
    res.status(status).render('perfil', {
      titulo: 'Meu perfil - Wonderland Coffee',
      dados: { nome, email },
      erro: mensagem,
      sucesso: null
    });

  try {
    const id = req.session.usuario.id;

    if (
      !nome ||
      nome.length > 100 ||
      !email ||
      email.length > 150 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return mostrarErro(400, 'Verifique o nome e o e-mail informados.');
    }

    // A senha só muda se a pessoa preencher "nova senha"
    const querTrocarSenha =
      typeof novaSenha === 'string' && novaSenha !== '';

    let novoHash = null;

    if (querTrocarSenha) {
      if (
        novaSenha.length < 8 ||
        Buffer.byteLength(novaSenha, 'utf8') > 72
      ) {
        return mostrarErro(
          400,
          'A nova senha deve ter pelo menos 8 caracteres.'
        );
      }

      if (typeof senhaAtual !== 'string' || !senhaAtual) {
        return mostrarErro(
          400,
          'Informe a senha atual para trocar a senha.'
        );
      }

      const conta = await authModel.buscarPorId(id);

      const senhaCorreta = conta
        ? await bcrypt.compare(senhaAtual, conta.senha_hash)
        : false;

      if (!senhaCorreta) {
        return mostrarErro(401, 'A senha atual está incorreta.');
      }

      novoHash = await bcrypt.hash(novaSenha, 12);
    }

    await authModel.atualizarPerfil(id, nome, email, novoHash);

    // Atualiza o nome guardado na sessão
    req.session.usuario.nome = nome;

    req.session.save(erro => {
      if (erro) return next(erro);
      res.redirect('/perfil?ok=1');
    });

  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') {
      return mostrarErro(409, 'Este e-mail já está em uso por outra conta.');
    }

    next(erro);
  }
};

// Excluir a conta após confirmação no formulário
exports.excluirConta = async (req, res, next) => {
  try {
    const id = req.session.usuario.id;
    await authModel.excluirConta(id);

    req.session.destroy(erro => {
      if (erro) return next(erro);
      res.clearCookie('connect.sid');
      res.redirect('/login?contaExcluida=1');
    });
  } catch (erro) {
    next(erro);
  }
};

// Encerrar sessão
exports.logout = (req, res, next) => {
  req.session.destroy(erro => {
    if (erro) return next(erro);

    res.clearCookie('connect.sid');
    res.redirect('/login');
  });
};
