const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { criarSessaoGuardada } = require('../src/lib/conta/sessaoGuardada.ts');

/** Armazém lento, como o SecureStore: cada operação leva um tempo e grava em dois passos. */
function armazemLento() {
  const dados = new Map();
  const espera = () => new Promise((r) => setTimeout(r, 5));
  return {
    dados,
    getItem: async (c) => (await espera(), dados.get(c) ?? null),
    setItem: async (c, v) => {
      dados.delete(c);
      await espera();
      dados.set(c, v);
    },
    removeItem: async (c) => (await espera(), void dados.delete(c)),
  };
}

describe('criarSessaoGuardada/3', () => {
  const nova = () => {
    const armazem = armazemLento();
    const limpezas = [];
    return { armazem, limpezas, s: criarSessaoGuardada(armazem, 'k', () => limpezas.push(armazem.dados.has('k'))) };
  };

  it('grava e lê', async () => {
    const { s } = nova();
    await s.gravar({ a: 1 }, s.vez());
    assert.deepEqual(await s.ler(), { a: 1 });
  });

  it('resposta que chega depois da saída não traz a sessão de volta', async () => {
    const { s, armazem } = nova();
    await s.gravar({ a: 1 }, s.vez());
    const vez = s.vez();
    await s.apagar();
    await s.gravar({ a: 2 }, vez);
    assert.equal(armazem.dados.size, 0);
  });

  it('gravação em andamento quando a pessoa sai também não sobra', async () => {
    const { s, armazem } = nova();
    const gravando = s.gravar({ a: 1 }, s.vez());
    await Promise.all([gravando, s.apagar()]);
    assert.equal(armazem.dados.size, 0);
  });

  it('entrar de novo logo depois de sair vale', async () => {
    const { s } = nova();
    const saindo = s.apagar();
    await Promise.all([saindo, s.gravar({ b: 1 }, s.vez())]);
    assert.deepEqual(await s.ler(), { b: 1 });
  });

  it('limpa as cópias antes e depois de apagar', async () => {
    const { s, limpezas } = nova();
    await s.gravar({ a: 1 }, s.vez());
    await s.apagar();
    assert.deepEqual(limpezas, [true, false]);
  });

  it('armazém com defeito: sem sessão, e a próxima gravação ainda funciona', async () => {
    const { s, armazem } = nova();
    const { setItem, getItem } = armazem;
    armazem.setItem = () => Promise.reject(new Error('x'));
    armazem.getItem = () => Promise.reject(new Error('x'));
    await assert.rejects(s.gravar({ a: 1 }, s.vez()));
    assert.equal(await s.ler(), null);
    Object.assign(armazem, { setItem, getItem });
    await s.gravar({ a: 2 }, s.vez());
    assert.deepEqual(await s.ler(), { a: 2 });
  });
});
