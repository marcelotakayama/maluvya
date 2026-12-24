import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validar } from '../../../src/dominio/contas/regras.ts';
import { esquemaFavorito } from '../../../src/dominio/favoritos/regras.ts';

const campos = (dados: unknown) => {
  const r = validar(esquemaFavorito, dados);
  return r.ok ? null : r.erro.campos;
};

describe('esquemaFavorito', () => {
  it('aceita postura pelo slug e sequência pronta pelo id', () => {
    assert.equal(campos({ tipo: 'postura', id: 'gato', favorito: true }), null);
    assert.equal(campos({ tipo: 'pronta', id: crypto.randomUUID(), favorito: false }), null);
  });
  it('o id segue o formato do tipo', () => {
    assert.deepEqual(campos({ tipo: 'postura', id: '../gato', favorito: true }), { id: 'Postura inválida.' });
    assert.deepEqual(campos({ tipo: 'pronta', id: 'gato', favorito: true }), { id: 'Sequência inválida.' });
  });
  it('recusa outro tipo', () =>
    assert.deepEqual(campos({ tipo: 'sequencia', id: 'gato', favorito: true }), { tipo: 'Tipo de favorito inválido.' }));
  it('exige dizer como fica', () => assert.deepEqual(campos({ tipo: 'postura', id: 'gato' }), { favorito: 'Diga se é favorito ou não.' }));
});
