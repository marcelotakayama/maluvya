import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { reaproveitar } from '../../src/aplicacao/reaproveitar.ts';

describe('reaproveitar/3', () => {
  const contador = () => {
    let [agora, vezes] = [0, 0];
    const conferir = reaproveitar(
      async () => ++vezes,
      100,
      () => agora,
    );
    return { conferir, passar: (ms: number) => void (agora += ms) };
  };
  it('pedidos juntos dividem uma conferência só, e a resposta vale pelo prazo', async () => {
    const { conferir, passar } = contador();
    assert.deepEqual(await Promise.all([conferir(), conferir(), conferir()]), [1, 1, 1]);
    passar(99);
    assert.equal(await conferir(), 1);
    passar(1);
    assert.equal(await conferir(), 2);
  });
  it('erro também passa a todos e não fica para sempre', async () => {
    let agora = 0;
    const conferir = reaproveitar(
      () => Promise.reject(new Error('x')),
      100,
      () => agora,
    );
    await assert.rejects(conferir());
    agora = 100;
    await assert.rejects(conferir());
  });
  it('sem relógio, usa o do sistema', async () => assert.equal(await reaproveitar(async () => 7, 1)(), 7));
});
