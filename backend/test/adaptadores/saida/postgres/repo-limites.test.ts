import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoLimites } from '../../../../src/adaptadores/saida/postgres/repo-limites.ts';
import { itComBanco } from '../../../support/banco.ts';

const chave = (c: string) => c.repeat(64).slice(0, 64);

describe('criarRepoLimites/1 · consumir', () => {
  itComBanco('permite até o limite e recusa a partir dele', async (tx) => {
    const repo = criarRepoLimites(tx);
    const k = chave('a');
    assert.deepEqual([await repo.consumir(k, 2, 900), await repo.consumir(k, 2, 900), await repo.consumir(k, 2, 900)], [true, true, false]);
  });

  itComBanco('cada chave tem a própria contagem', async (tx) => {
    const repo = criarRepoLimites(tx);
    assert.equal(await repo.consumir(chave('b'), 1, 900), true);
    assert.equal(await repo.consumir(chave('c'), 1, 900), true);
  });

  itComBanco('tentativas fora da janela não contam', async (tx) => {
    const repo = criarRepoLimites(tx);
    const k = chave('d');
    await tx`insert into public.limites_auth (chave, criado_em) values (${k}, now() - interval '1 hour')`;
    assert.equal(await repo.consumir(k, 1, 60), true);
  });

  itComBanco('roda como service_role e devolve o papel original no fim', async (tx) => {
    await criarRepoLimites(tx).consumir(chave('e'), 1, 900);
    const [r] = await tx`select current_user as papel`;
    assert.equal(r?.papel, 'postgres');
  });
});

describe('criarRepoLimites/1 · limpar', () => {
  itComBanco('zera a contagem da chave', async (tx) => {
    const repo = criarRepoLimites(tx);
    const k = chave('f');
    await repo.consumir(k, 1, 900);
    await repo.limpar(k);
    assert.equal(await repo.consumir(k, 1, 900), true);
  });
});
