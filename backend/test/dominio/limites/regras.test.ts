import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chaveDoLimite, redeDoIp } from '../../../src/dominio/limites/regras.ts';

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

describe('redeDoIp/1', () => {
  it('IPv6 vale pela rede /64, escrito de qualquer jeito', () => {
    for (const ip of ['2001:db8:1:2::1', '2001:0DB8:0001:0002:ffff:0:0:9', '2001:db8:1:2:3:4:5:6', '2001:db8:1:2::1%eth0']) {
      assert.equal(redeDoIp(ip), '2001:db8:1:2::/64', ip);
    }
    assert.deepEqual(
      [redeDoIp('::1'), redeDoIp('fe80::'), redeDoIp('2001:db8::5')],
      ['0:0:0:0::/64', 'fe80:0:0:0::/64', '2001:db8:0:0::/64'],
    );
  });
  it('IPv4 fica inteiro, também quando vem como IPv6', () => {
    assert.deepEqual(
      [redeDoIp('10.0.0.7'), redeDoIp('::ffff:10.0.0.7'), redeDoIp('::FFFF:10.0.0.7')],
      ['10.0.0.7', '10.0.0.7', '10.0.0.7'],
    );
  });
  it('o que não é IP fica como veio', () => {
    for (const ip of ['sem-ip', 'x:y', '']) assert.equal(redeDoIp(ip), ip);
  });
});
