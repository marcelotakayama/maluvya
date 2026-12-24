import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarLimiteGeral } from '../../../src/aplicacao/limites/geral.ts';

describe('criarLimiteGeral/3', () => {
  it('barra só quem passou do limite, até a janela virar', () => {
    let agora = 0;
    const cabe = criarLimiteGeral(2, 1000, () => agora);
    assert.deepEqual([cabe('a'), cabe('a'), cabe('a'), cabe('b')], [true, true, false, true]);
    agora = 999;
    assert.equal(cabe('a'), false);
    agora = 1000;
    assert.equal(cabe('a'), true);
  });
  it('sem relógio informado, usa o do sistema', () => assert.equal(criarLimiteGeral(1, 1000)('a'), true));
});
