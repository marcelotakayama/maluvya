// Testes dos filtros vindos da URL. Rodar: npm test --workspace @maluvya/content
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filtrosDosParams, rotuloDe, valorConhecido } from '../src/filtros.ts';

const HERDADOS = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf'];

test('nomes herdados de Object não viram filtro', () => {
  for (const nome of HERDADOS) {
    const { filtros } = filtrosDosParams({ regiao: nome, tipo: nome, posicao: nome, musculo: nome });
    assert.deepEqual(filtros, { regiao: [], tipo: [], posicao: [], musculo: [] }, nome);
  }
});

test('nomes herdados misturados com valores válidos: só os válidos ficam', () => {
  const { filtros } = filtrosDosParams({ regiao: '__proto__,quadril,constructor', posicao: ['toString', 'em-pe'] });
  assert.deepEqual(filtros.regiao, ['quadril']);
  assert.deepEqual(filtros.posicao, ['em-pe']);
});

test('valorConhecido aceita só chaves próprias do vocabulário', () => {
  assert.equal(valorConhecido('regiao', 'quadril'), true);
  for (const nome of HERDADOS) assert.equal(valorConhecido('regiao', nome), false, nome);
});

test('rotuloDe devolve texto, nunca um objeto ou função herdados', () => {
  assert.equal(rotuloDe('posicao', 'em-pe'), 'Em pé');
  for (const nome of HERDADOS) assert.equal(rotuloDe('regiao', nome), nome);
});
