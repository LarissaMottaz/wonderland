const pedidoModel = require('../models/pedidoModel');
const cardapioModel = require('../models/cardapioModel');
const livrosModel = require('../models/livrosModel');

// Lê o id escolhido no formulário.
// Vazio = nada escolhido (null). Inválido = false.
function lerId(valor) {
  if (valor === undefined || valor === '') return null;

  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0 ? numero : false;
}

// Lê a quantidade (número inteiro, mínimo 1)
function lerQuantidade(valor) {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= 1 ? numero : false;
}

// Guarda o que a pessoa escolheu, para repor no formulário se der erro
function lerEscolha(body) {
  return {
    produto: String(body.produto || ''),
    quantidadeProduto: String(body.quantidadeProduto || '1'),
    livro: String(body.livro || ''),
    quantidadeLivro: String(body.quantidadeLivro || '1')
  };
}

// Monta e mostra a página com o cardápio e os livros atuais
async function mostrarFormulario(req, res, extra) {
  const dados = extra || {};

  const idUsuario = await pedidoModel.buscarIdUsuario(
    req.session.usuario.id
  );

  const [produtos, livros] = await Promise.all([
    cardapioModel.listarTodos(),
    livrosModel.listarTodos()
  ]);

  res.status(dados.status || 200).render('criarPedido', {
    titulo: 'Fazer pedido - Wonderland Coffee',
    pagina: 'criar-pedido',
    podePedir: idUsuario !== null,
    produtos: produtos.map(p => ({ ...p, preco: Number(p.preco) })),
    livros: livros.map(l => ({ ...l, preco: Number(l.preco) })),
    erro: dados.erro || null,
    sucesso: dados.sucesso || null,
    escolha: dados.escolha || {}
  });
}

// Exibir a página "Fazer pedido"
exports.formCriar = async (req, res, next) => {
  try {
    const ok = Number(req.query.ok);

    await mostrarFormulario(req, res, {
      sucesso: Number.isInteger(ok) && ok > 0
        ? 'Pedido nº ' + ok + ' salvo com sucesso!'
        : null
    });

  } catch (erro) {
    next(erro);
  }
};

// Salvar o pedido no banco
exports.criar = async (req, res, next) => {
  try {
    const idUsuario = await pedidoModel.buscarIdUsuario(
      req.session.usuario.id
    );

    if (idUsuario === null) {
      return await mostrarFormulario(req, res, {
        status: 403,
        erro: 'Apenas contas de cliente podem fazer pedidos.'
      });
    }

    const escolha = lerEscolha(req.body);

    const idProduto = lerId(escolha.produto);
    const idLivro = lerId(escolha.livro);

    if (idProduto === false || idLivro === false) {
      return await mostrarFormulario(req, res, {
        status: 400,
        erro: 'Item inválido. Escolha novamente.',
        escolha
      });
    }

    const itens = [];

    if (idProduto !== null) {
      const quantidade = lerQuantidade(escolha.quantidadeProduto);

      if (quantidade === false) {
        return await mostrarFormulario(req, res, {
          status: 400,
          erro: 'A quantidade deve ser um número inteiro, de 1 em diante.',
          escolha
        });
      }

      itens.push({ tipo: 'produto', id: idProduto, quantidade });
    }

    if (idLivro !== null) {
      const quantidade = lerQuantidade(escolha.quantidadeLivro);

      if (quantidade === false) {
        return await mostrarFormulario(req, res, {
          status: 400,
          erro: 'A quantidade deve ser um número inteiro, de 1 em diante.',
          escolha
        });
      }

      itens.push({ tipo: 'livro', id: idLivro, quantidade });
    }

    if (itens.length === 0) {
      return await mostrarFormulario(req, res, {
        status: 400,
        erro: 'Escolha pelo menos um item do cardápio ou um livro.',
        escolha
      });
    }

    const idPedido = await pedidoModel.criarPedido(idUsuario, itens);

    return res.redirect('/criar-pedido?ok=' + idPedido);

  } catch (erro) {
    // Mensagens pensadas para a pessoa (estoque, item removido...)
    if (erro instanceof pedidoModel.ErroPedido) {
      try {
        return await mostrarFormulario(req, res, {
          status: 409,
          erro: erro.message,
          escolha: lerEscolha(req.body)
        });
      } catch (erro2) {
        return next(erro2);
      }
    }

    next(erro);
  }
};