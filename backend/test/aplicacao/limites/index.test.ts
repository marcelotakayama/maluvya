import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarLimites } from '../../../src/aplicacao/limites/index.ts';
import { chaveDoLimite } from '../../../src/dominio/limites/regras.ts';
import type { RepoLimites } from '../../../src/aplicacao/limites/index.ts';
import { capturarLog } from '../../support/fakes.ts';

const repo = (sobre: Partial<RepoLimites> = {}) => {
  const chamadas: unknown[][] = [];
  const r: RepoLimites = {
    consumir: async (...a) => (chamadas.push(['consumir', ...a]), true),
    limpar: async (...a) => void chamadas.push(['limpar', ...a]),
    ...sobre,
  };
  return { r, chamadas };
};

describe('criarLimites/2 · consumir', () => {
  it('passa a chave em hash, o limite e a janela para o repositório', async () => {
    const { r, chamadas } = repo();
    assert.equal(await criarLimites(r, 900).consumir('email', 'ana@example.com', 5), true);
    assert.deepEqual(chamadas, [['consumir', await chaveDoLimite('email', 'ana@example.com'), 5, 900]]);
  });

  it('uma chave pode ter a própria janela', async () => {
    const { r, chamadas } = repo();
    await criarLimites(r, 900).consumir('troca', 'u', 1, 65);
    assert.equal(chamadas[0]?.[3], 65);
  });

  it('devolve false quando o limite foi atingido', async () => {
    const { r } = repo({ consumir: async () => false });
    assert.equal(await criarLimites(r, 900).consumir('ip', '10.0.0.1', 60), false);
  });

  it('falha fechada: erro no banco recusa o pedido e loga só o código', async () => {
    const { r } = repo({ consumir: async () => Promise.reject(Object.assign(new Error('x'), { code: '08006' })) });
    let resultado: boolean | undefined;
    const log = await capturarLog(async () => (resultado = await criarLimites(r, 900).consumir('ip', '1', 1)));
    assert.equal(resultado, false);
    assert.deepEqual(log, [['limite: falha ao conferir', '08006']]);
  });
});

describe('criarLimites/2 · limpar', () => {
  it('zera a chave em hash', async () => {
    const { r, chamadas } = repo();
    await criarLimites(r, 900).limpar('email', 'ana@example.com');
    assert.deepEqual(chamadas, [['limpar', await chaveDoLimite('email', 'ana@example.com')]]);
  });

  it('erro ao limpar não derruba o pedido', async () => {
    const { r } = repo({ limpar: async () => Promise.reject(new TypeError('x')) });
    const log = await capturarLog(() => criarLimites(r, 900).limpar('email', 'a'));
    assert.deepEqual(log, [['limite: falha ao limpar', 'TypeError']]);
  });
});
