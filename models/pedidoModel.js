const db = require('../db');

// Erro com mensagem pensada para ser mostrada à pessoa
class ErroPedido extends Error {}

// Descobre o id_usuario (cliente) a partir da conta logada.
// Contas de funcionário não têm registro em Usuario.
async function buscarIdUsuario(idCadastro) {
  const [resultados] = await db.execute(
    'SELECT id_usuario FROM Usuario WHERE id_cadastro = ? LIMIT 1',
    [idCadastro]
  );

  return resultados[0] ? resultados[0].id_usuario : null;
}

// Cria o pedido e seus itens de uma vez só (transação):
// ou grava tudo, ou não grava nada.
// itens = [{ tipo: 'produto' | 'livro', id, quantidade }]
async function criarPedido(idUsuario, itens) {
  const conexao = await db.getConnection();

  try {
    await conexao.beginTransaction();

    // 1) Confere cada item e pega o preço atual no banco
    const linhas = [];

    for (const item of itens) {
      let registro;

      if (item.tipo === 'produto') {
        const [r] = await conexao.execute(
          'SELECT nome, preco, estoque FROM Cafeteria WHERE id_produto = ?',
          [item.id]
        );
        registro = r[0];
      } else {
        const [r] = await conexao.execute(
          'SELECT titulo AS nome, preco, estoque FROM Livraria WHERE id_livro = ?',
          [item.id]
        );
        registro = r[0];
      }

      if (!registro) {
        throw new ErroPedido('Um dos itens escolhidos não existe mais.');
      }

      if (item.quantidade > registro.estoque) {
        throw new ErroPedido(
          'Estoque insuficiente para "' + registro.nome +
          '" (disponível: ' + registro.estoque + ').'
        );
      }

      linhas.push({
        idProduto: item.tipo === 'produto' ? item.id : null,
        idLivro: item.tipo === 'livro' ? item.id : null,
        quantidade: item.quantidade,
        precoUnitario: registro.preco
      });
    }

    // 2) Cria o pedido (status e data usam os valores padrão do banco)
    const [pedido] = await conexao.execute(
      'INSERT INTO Pedidos (id_usuario) VALUES (?)',
      [idUsuario]
    );

    // 3) Grava os itens
    for (const linha of linhas) {
      await conexao.execute(
        `INSERT INTO Itens_Pedido
         (id_pedido, id_produto, id_livro, quantidade, preco_unitario)
         VALUES (?, ?, ?, ?, ?)`,
        [
          pedido.insertId,
          linha.idProduto,
          linha.idLivro,
          linha.quantidade,
          linha.precoUnitario
        ]
      );
    }

    await conexao.commit();
    return pedido.insertId;

  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

module.exports = {
  ErroPedido,
  buscarIdUsuario,
  criarPedido
};