import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoAnotacoes } from '../../../../src/adaptadores/saida/postgres/repo-anotacoes.ts';
import { itComBanco } from '../../../support/banco.ts';
import { criarUsuario } from '../../../support/fabrica.ts';

describe('criarRepoAnotacoes/1', () => {
  itComBanco('uma por postura: guardar de novo troca o texto', async (tx) => {
    const repo = criarRepoAnotacoes(tx);
    const ana = await criarUsuario(tx);
    for (const [pose, texto] of [
      ['gato', 'a'],
      ['arco', 'b'],
      ['gato', 'c'],
    ] as const)
      await repo.guardar(ana.id, { pose, texto });
    assert.deepEqual(await repo.listar(ana.id), [
      { pose: 'arco', texto: 'b' },
      { pose: 'gato', texto: 'c' },
    ]);
    assert.equal(await repo.outras(ana.id, 'gato'), 1);
  });
  itComBanco('apaga só a própria', async (tx) => {
    const repo = criarRepoAnotacoes(tx);
    const [ana, bia] = [await criarUsuario(tx), await criarUsuario(tx)];
    for (const u of [ana, bia]) await repo.guardar(u.id, { pose: 'gato', texto: 'x' });
    await repo.emFila(ana.id, (r) => r.apagar(ana.id, 'gato'));
    assert.deepEqual([await repo.listar(ana.id), (await repo.listar(bia.id)).length], [[], 1]);
  });
});
