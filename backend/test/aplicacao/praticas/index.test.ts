import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  avaliarPratica,
  excluirPratica,
  lerHistorico,
  limparHistorico,
  registrarPratica,
  resumoAvaliacoes,
} from '../../../src/aplicacao/praticas/index.ts';
import { MAX_POR_DIA } from '../../../src/dominio/praticas/regras.ts';
import { pratica } from '../../support/fabrica.ts';
import { depsPapeisFalsas, praticasFalsas } from '../../support/fakes.ts';

const EU = 'usuario-1';
const ok = (valor: unknown) => ({ ok: true, valor });

describe('lerHistorico/2', () => {
  it('os dias e as últimas práticas', async () => {
    const p = pratica();
    assert.deepEqual(await lerHistorico({ praticas: praticasFalsas([p]) }, EU), ok({ dias: [p.dia], recentes: [p] }));
  });
});

describe('registrarPratica/3', () => {
  it('guarda, e diz que guardou', async () => {
    const praticas = praticasFalsas();
    const p = pratica();
    assert.deepEqual(await registrarPratica({ praticas }, EU, p), ok(true));
    assert.deepEqual(praticas.chamadas.at(-1), ['guardar', EU, p]);
  });
  it('com o histórico desligado, não guarda nada e não é erro', async () => {
    const praticas = praticasFalsas([], { ligado: async () => false });
    assert.deepEqual(await registrarPratica({ praticas }, EU, pratica()), ok(false));
    assert.ok(!praticas.chamadas.some(([m]) => m === 'guardar'));
  });
  it('no teto do dia, não guarda', async () => {
    const praticas = praticasFalsas([], { noDia: async () => MAX_POR_DIA });
    assert.deepEqual(await registrarPratica({ praticas }, EU, pratica()), ok(false));
  });
  it('entrada inválida não chega ao banco; o prazo conta a partir de agora', async () => {
    const praticas = praticasFalsas();
    const r = await registrarPratica({ praticas }, EU, pratica({ dia: '2026-12-25' }), new Date('2027-06-01T12:00:00Z'));
    assert.deepEqual(!r.ok && r.erro.campos, { dia: 'Dia inválido.' });
    assert.deepEqual(praticas.chamadas, []);
  });
});

describe('avaliarPratica/3', () => {
  it('guarda a resposta de uma prática da pessoa', async () => {
    const p = pratica();
    const praticas = praticasFalsas([p]);
    assert.deepEqual(await avaliarPratica({ praticas }, EU, { id: p.id, ajudou: 'sim' }), ok(null));
    assert.deepEqual(praticas.chamadas, [['avaliar', EU, p.id, 'sim']]);
  });
  it('prática que não está no histórico ou resposta inválida: recusa', async () => {
    const praticas = praticasFalsas();
    const { id } = pratica();
    assert.deepEqual(await avaliarPratica({ praticas }, EU, { id, ajudou: 'nao' }), { ok: false, erro: { codigo: 'inexistente' } });
    assert.equal((await avaliarPratica({ praticas }, EU, { id, ajudou: 'x' })).ok, false);
  });
});

describe('resumoAvaliacoes/2', () => {
  it('só admin lê as somas', async () => {
    const deps = { praticas: praticasFalsas(), ...depsPapeisFalsas({ adm: 'admin', prof: 'professor' }) };
    assert.deepEqual(await resumoAvaliacoes(deps, 'adm'), ok({ sim: 2, um_pouco: 1, nao: 0, itens: [] }));
    assert.deepEqual(await resumoAvaliacoes(deps, 'prof'), { ok: false, erro: { codigo: 'sem_permissao' } });
  });
});

describe('excluirPratica/3 e limparHistorico/2', () => {
  it('apaga uma, ou todas', async () => {
    const praticas = praticasFalsas([pratica()]);
    const { id } = pratica();
    assert.deepEqual(await excluirPratica({ praticas }, EU, { id }), ok(null));
    assert.deepEqual(praticas.chamadas, [['excluir', EU, id]]);
    assert.deepEqual(await limparHistorico({ praticas }, EU), ok(null));
    assert.deepEqual(praticas.chamadas.at(-1), ['limpar', EU]);
  });
  it('id inválido é recusado', async () => {
    assert.equal((await excluirPratica({ praticas: praticasFalsas() }, EU, { id: 'x' })).ok, false);
  });
});
