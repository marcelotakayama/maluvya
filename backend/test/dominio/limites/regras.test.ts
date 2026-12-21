import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chaveDoLimite } from '../../../src/dominio/limites/regras.ts';

describe('chaveDoLimite/2', () => {
  it('é um SHA-256 de 64 caracteres, sem o valor em claro', async () => {
    const chave = await chaveDoLimite('email', 'ana@example.com');
    assert.match(chave, /^[0-9a-f]{64}$/);
    assert.ok(!chave.includes('ana'));
  });

  it('o tipo faz parte da chave: o mesmo valor como IP e como e-mail não se misturam', async () => {
    assert.notEqual(await chaveDoLimite('ip', 'x'), await chaveDoLimite('email', 'x'));
  });

  it('é determinística', async () => {
    assert.equal(await chaveDoLimite('ip', '10.0.0.1'), await chaveDoLimite('ip', '10.0.0.1'));
  });
});
