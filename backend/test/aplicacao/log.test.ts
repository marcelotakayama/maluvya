import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { nomeDoErro } from '../../src/aplicacao/log.ts';

describe('nomeDoErro/1', () => {
  it('prefere o código do erro (ex.: código do Postgres)', () => {
    assert.equal(nomeDoErro(Object.assign(new Error('e-mail ana@example.com'), { code: '23505' })), '23505');
  });

  it('usa o nome quando não há código, nunca a mensagem', () => {
    assert.equal(nomeDoErro(new TypeError('dado sensível')), 'TypeError');
  });

  it('cai em "desconhecido" para o que não é erro', () => {
    assert.equal(nomeDoErro('texto'), 'desconhecido');
    assert.equal(nomeDoErro(null), 'desconhecido');
  });
});
