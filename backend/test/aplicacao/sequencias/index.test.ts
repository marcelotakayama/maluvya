import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { excluirSequencia, listarSequencias, salvarSequencia } from '../../../src/aplicacao/sequencias/index.ts';
import { MAX_SEQUENCIAS } from '../../../src/dominio/sequencias/regras.ts';
import { dadosSequencia, sequencia } from '../../support/fabrica.ts';
import { sequenciasFalsas } from '../../support/fakes.ts';

const EU = 'usuario-1';
const feitas = (r: ReturnType<typeof sequenciasFalsas>) => r.chamadas.map(([m]) => m);

describe('listarSequencias/2', () => {
  it('devolve as do usuário', async () => {
    const s = sequencia();
    assert.deepEqual(await listarSequencias({ sequencias: sequenciasFalsas([s]) }, EU), [s]);
  });
});

describe('salvarSequencia/3', () => {
  it('id novo: cria', async () => {
    const repo = sequenciasFalsas();
    const d = dadosSequencia();
    const r = await salvarSequencia({ sequencias: repo }, EU, d);
    assert.equal(r.ok && r.valor.id, d.id);
    assert.deepEqual(feitas(repo), ['emFila', 'alterar', 'quantas', 'criar']);
  });
  it('id que já é da pessoa: altera, mesmo com a conta no limite', async () => {
    const s = sequencia();
    const repo = sequenciasFalsas([s], { quantas: async () => MAX_SEQUENCIAS });
    const r = await salvarSequencia({ sequencias: repo }, EU, dadosSequencia({ id: s.id, nome: 'Outro' }));
    assert.equal(r.ok && r.valor.nome, 'Outro');
    assert.deepEqual(feitas(repo), ['emFila', 'alterar']);
  });
  it('no limite, não cria', async () => {
    const repo = sequenciasFalsas([], { quantas: async () => MAX_SEQUENCIAS });
    assert.deepEqual(await salvarSequencia({ sequencias: repo }, EU, dadosSequencia()), {
      ok: false,
      erro: { codigo: 'limite_sequencias' },
    });
  });
  it('id de outra pessoa: recusa sem dizer por quê', async () => {
    const repo = sequenciasFalsas([], { criar: async () => null });
    assert.deepEqual(await salvarSequencia({ sequencias: repo }, EU, dadosSequencia()), { ok: false, erro: { codigo: 'dados_invalidos' } });
  });
  it('entrada inválida não chega ao banco', async () => {
    const repo = sequenciasFalsas();
    const r = await salvarSequencia({ sequencias: repo }, EU, dadosSequencia({ itens: [] }));
    assert.equal(!r.ok && r.erro.codigo, 'dados_invalidos');
    assert.deepEqual(repo.chamadas, []);
  });
});

describe('excluirSequencia/3', () => {
  it('exclui pelo id', async () => {
    const s = sequencia();
    const repo = sequenciasFalsas([s]);
    assert.deepEqual(await excluirSequencia({ sequencias: repo }, EU, { id: s.id }), { ok: true, valor: null });
    assert.deepEqual(repo.chamadas, [['excluir', EU, s.id]]);
  });
  it('id inválido: recusa', async () => {
    assert.equal((await excluirSequencia({ sequencias: sequenciasFalsas() }, EU, { id: 'x' })).ok, false);
  });
});
