
const db = require('../db');

// Busca uma conta pelo e-mail e identifica
// se pertence a um cliente ou funcionário.
async function buscarPorEmail(email) {
  const [resultados] = await db.execute(
    `SELECT
       c.id_cadastro,
       c.nome,
       c.email,
       c.senha_hash,
       u.id_usuario,
       f.id_funcionario,
       f.cargo
     FROM Cadastro c
     LEFT JOIN Usuario u
       ON u.id_cadastro = c.id_cadastro
     LEFT JOIN Funcionario f
       ON f.id_cadastro = c.id_cadastro
     WHERE c.email = ?
     LIMIT 1`,
    [email]
  );

  return resultados[0] || null;
}

// Cadastra um cliente com senha já protegida
// pelo bcrypt no controller.
async function cadastrarCliente(nome, email, senhaHash) {
  const conexao = await db.getConnection();

  try {
    await conexao.beginTransaction();

    const [resultado] = await conexao.execute(
      `INSERT INTO Cadastro
       (nome, email, senha_hash)
       VALUES (?, ?, ?)`,
      [nome, email, senhaHash]
    );

    await conexao.execute(
      `INSERT INTO Usuario (id_cadastro)
       VALUES (?)`,
      [resultado.insertId]
    );

    await conexao.commit();
    return resultado.insertId;

  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

// Busca os dados da conta pelo id (usado na página de perfil).
async function buscarPorId(id) {
  const [resultados] = await db.execute(
    `SELECT id_cadastro, nome, email, senha_hash
     FROM Cadastro
     WHERE id_cadastro = ?
     LIMIT 1`,
    [id]
  );

  return resultados[0] || null;
}

// Atualiza nome e e-mail. Se vier um novo hash de senha,
// atualiza a senha na mesma operação.
async function atualizarPerfil(id, nome, email, senhaHash) {
  if (senhaHash) {
    await db.execute(
      `UPDATE Cadastro
       SET nome = ?, email = ?, senha_hash = ?
       WHERE id_cadastro = ?`,
      [nome, email, senhaHash, id]
    );
    return;
  }

  await db.execute(
    `UPDATE Cadastro
     SET nome = ?, email = ?
     WHERE id_cadastro = ?`,
    [nome, email, id]
  );
}

// Exclui pedidos antes da conta porque a chave estrangeira não os apaga em cascata.
async function excluirConta(id) {
  const conexao = await db.getConnection();

  try {
    await conexao.beginTransaction();

    const [usuarios] = await conexao.execute(
      `SELECT id_usuario
       FROM Usuario
       WHERE id_cadastro = ?
       FOR UPDATE`,
      [id]
    );

    if (usuarios.length > 0) {
      await conexao.execute(
        'DELETE FROM Pedidos WHERE id_usuario = ?',
        [usuarios[0].id_usuario]
      );
    }

    const [resultado] = await conexao.execute(
      'DELETE FROM Cadastro WHERE id_cadastro = ?',
      [id]
    );

    if (resultado.affectedRows === 0) {
      throw new Error('A conta não foi encontrada para exclusão.');
    }

    await conexao.commit();
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

module.exports = {
  buscarPorEmail,
  cadastrarCliente,
  buscarPorId,
  atualizarPerfil,
  excluirConta
};
