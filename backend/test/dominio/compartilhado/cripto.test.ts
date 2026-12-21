import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hashHex } from '../../../src/dominio/compartilhado/cripto.ts';

describe('hashHex/2', () => {
  it('calcula SHA-256 em hexadecimal minúsculo', async () => {
    assert.equal(await hashHex('SHA-256', 'abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('calcula SHA-1', async () => {
    assert.equal(await hashHex('SHA-1', 'abc'), 'a9993e364706816aba3e25717850c26c9cd0d89d');
  });
});
