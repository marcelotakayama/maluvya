import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { conferir, percentil } from '../src/operacao/local.ts';

describe('percentil/2', () => {
  it('devolve o valor que cobre a parte pedida, sem depender da ordem', () => {
    assert.equal(percentil([4, 1, 3, 2], 0.5), 2);
    assert.equal(percentil([4, 1, 3, 2], 0.95), 4);
  });
  it('sem medidas, devolve zero', () => assert.equal(percentil([], 0.95), 0));
});

describe('conferir/1', () => {
  it('passa quando tudo bate', () => assert.doesNotThrow(() => conferir({ a: true })));
  it('falha dizendo só o que não bateu', () => assert.throws(() => conferir({ a: true, b: false }), /não passou: b$/));
});
