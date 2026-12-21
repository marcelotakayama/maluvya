import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { falha, ok } from '../../../src/dominio/compartilhado/resultado.ts';

describe('ok/1', () => {
  it('embrulha o valor como sucesso', () => {
    assert.deepEqual(ok(42), { ok: true, valor: 42 });
  });
});

describe('falha/1', () => {
  it('embrulha o motivo como falha', () => {
    assert.deepEqual(falha('motivo'), { ok: false, erro: 'motivo' });
  });
});
