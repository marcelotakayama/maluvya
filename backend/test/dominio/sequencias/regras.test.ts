import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validar } from '../../../src/dominio/contas/regras.ts';
import { esquemasSequencias, MAX_ITENS } from '../../../src/dominio/sequencias/regras.ts';
import { dadosSequencia } from '../../support/fabrica.ts';

const campos = (attrs: Record<string, unknown>) => {
  const r = validar(esquemasSequencias.salvar, { ...dadosSequencia(), ...attrs });
  return r.ok ? null : r.erro.campos;
};
const itens = (duracao: unknown, pose: unknown = 'gato') => ({ itens: [{ pose, duracao }] });

describe('esquemasSequencias.salvar', () => {
  it('aceita posturas com e sem tempo, com e sem descanso', () => {
    assert.equal(campos({}), null);
    assert.equal(campos({ descanso: null }), null);
  });
  it('aceita a mesma postura mais de uma vez', () => {
    assert.equal(
      campos({
        itens: [
          { pose: 'gato', duracao: 30 },
          { pose: 'gato', duracao: 30 },
        ],
      }),
      null,
    );
  });
  it('apara o nome e exige um', () => {
    const r = validar(esquemasSequencias.salvar, dadosSequencia({ nome: '  Pernas ' }));
    assert.equal(r.ok && r.valor.nome, 'Pernas');
    assert.deepEqual(campos({ nome: '  ' }), { nome: 'Dê um nome para a sequência.' });
    assert.deepEqual(campos({ nome: 'x'.repeat(81) }), { nome: 'Use até 80 caracteres.' });
  });
  it('exige pelo menos uma postura e respeita o teto', () => {
    const muitas = (n: number) => ({ itens: Array.from({ length: n }, () => ({ pose: 'gato', duracao: null })) });
    assert.deepEqual(campos({ itens: [] }), { itens: 'Adicione pelo menos uma postura.' });
    assert.equal(campos(muitas(MAX_ITENS)), null);
    assert.deepEqual(campos(muitas(MAX_ITENS + 1)), { itens: 'Use até 200 posturas por sequência.' });
  });
  it('tempo vai de 5 segundos a 30 minutos, inteiro', () => {
    for (const t of [5, 1800]) assert.equal(campos(itens(t)), null);
    for (const t of [0, 4, 1801, 7.5, '30'])
      assert.deepEqual(campos(itens(t)), { itens: 'Use um tempo entre 5 segundos e 30 minutos.' }, String(t));
    assert.deepEqual(campos({ descanso: 2 }), { descanso: 'Use um tempo entre 5 segundos e 30 minutos.' });
  });
  it('a postura pode ser dos dois lados', () => {
    const r = validar(esquemasSequencias.salvar, dadosSequencia({ itens: [{ pose: 'gato', duracao: 30, lados: true }] }));
    assert.deepEqual(r.ok && r.valor.itens, [{ pose: 'gato', duracao: 30, lados: true }]);
    assert.deepEqual(campos({ itens: [{ pose: 'gato', duracao: 30, lados: 'sim' }] }), { itens: 'Postura inválida.' });
  });
  it('a postura precisa ter formato de slug', () => {
    for (const p of ['Gato', '../gato', '', 'a--b', 7]) assert.deepEqual(campos(itens(30, p)), { itens: 'Postura inválida.' }, String(p));
  });
  it('o id precisa ser UUID', () => assert.deepEqual(campos({ id: '1' }), { id: 'Sequência inválida.' }));
});
