import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { executarRemocao, USO } from '../../../../src/adaptadores/entrada/cli/duas-etapas.ts';
import { depsPapeisFalsas } from '../../../support/fakes.ts';

describe('executarRemocao/2', () => {
  it('remove pelo e-mail normalizado', async () => {
    const deps = depsPapeisFalsas();
    const r = await executarRemocao([' Bia@Example.com '], deps);
    assert.equal(r.codigo, 0);
    assert.match(r.mensagem, /^bia@example\.com: duas etapas removidas/);
    assert.deepEqual(deps.papeis.chamadas, [['removerDuasEtapas', 'bia@example.com']]);
  });
  it('argumentos errados, e-mail inválido e conta inexistente saem com erro', async () => {
    assert.deepEqual(await executarRemocao([], depsPapeisFalsas()), { codigo: 1, mensagem: USO });
    assert.deepEqual(await executarRemocao(['bia'], depsPapeisFalsas()), { codigo: 1, mensagem: 'e-mail inválido: bia' });
    assert.deepEqual(await executarRemocao(['x@example.com'], depsPapeisFalsas({}, { removerDuasEtapas: async () => false })), {
      codigo: 1,
      mensagem: 'nenhuma conta com o e-mail x@example.com',
    });
  });
});
