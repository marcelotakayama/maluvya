import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { listarAnotacoes, salvarAnotacao } from '../../../src/aplicacao/anotacoes/index.ts';
import { MAX_ANOTACOES } from '../../../src/dominio/anotacoes/regras.ts';
import { anotacoesFalsas } from '../../support/fakes.ts';

const EU = 'usuario-1';
const GATO = { pose: 'gato', texto: 'Usar bloco.' };
const ok = (valor: unknown) => ({ ok: true, valor });

describe('listarAnotacoes/2', () => {
  it('as da pessoa', async () => assert.deepEqual(await listarAnotacoes({ anotacoes: anotacoesFalsas([GATO]) }, EU), ok([GATO])));
});

describe('salvarAnotacao/3', () => {
  it('guarda o texto', async () => {
    const anotacoes = anotacoesFalsas();
    assert.deepEqual(await salvarAnotacao({ anotacoes }, EU, GATO), ok(null));
    assert.deepEqual(anotacoes.chamadas.at(-1), ['guardar', EU, GATO]);
  });
  it('texto vazio apaga, mesmo no limite', async () => {
    const anotacoes = anotacoesFalsas([], { outras: async () => MAX_ANOTACOES });
    assert.deepEqual(await salvarAnotacao({ anotacoes }, EU, { ...GATO, texto: ' ' }), ok(null));
    assert.deepEqual(anotacoes.chamadas.at(-1), ['apagar', EU, 'gato']);
  });
  it('no limite, não aceita mais uma', async () => {
    const anotacoes = anotacoesFalsas([], { outras: async () => MAX_ANOTACOES });
    assert.deepEqual(await salvarAnotacao({ anotacoes }, EU, GATO), { ok: false, erro: { codigo: 'limite_anotacoes' } });
  });
  it('entrada inválida não chega ao banco', async () => {
    const anotacoes = anotacoesFalsas();
    assert.equal((await salvarAnotacao({ anotacoes }, EU, { pose: 'gato' })).ok, false);
    assert.deepEqual(anotacoes.chamadas, []);
  });
});
