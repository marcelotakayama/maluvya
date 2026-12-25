import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validar } from '../../../src/dominio/contas/regras.ts';
import { diaAceito, esquemasPraticas } from '../../../src/dominio/praticas/regras.ts';
import { pratica } from '../../support/fabrica.ts';

const AGORA = new Date('2026-12-25T23:30:00Z');
const campos = (attrs: Record<string, unknown>) => {
  const r = validar(esquemasPraticas.registrar(AGORA), { ...pratica({ dia: '2026-12-25' }), ...attrs });
  return r.ok ? null : r.erro.campos;
};

describe('diaAceito/2', () => {
  it('de 30 dias atrás até amanhã (quem está à frente no fuso)', () => {
    assert.deepEqual(
      ['2026-11-24', '2026-11-25', '2026-12-25', '2026-12-26', '2026-12-27'].map((d) => diaAceito(d, AGORA)),
      [false, true, true, true, false],
    );
  });
});

describe('esquemasPraticas', () => {
  it('aceita uma prática completa', () => assert.equal(campos({}), null));
  it('recusa dia que não existe, fora do prazo ou fora do formato', () => {
    for (const dia of ['2026-02-30', '2026-01-01', '25/12/2026', 7])
      assert.deepEqual(campos({ dia }), { dia: 'Dia inválido.' }, String(dia));
  });
  it('recusa números e textos fora do limite', () => {
    assert.ok(campos({ segundos: 0 })?.segundos && campos({ segundos: 86_401 })?.segundos && campos({ segundos: 1.5 })?.segundos);
    assert.ok(campos({ posturas: 0 })?.posturas && campos({ posturas: 201 })?.posturas);
    assert.ok(campos({ nome: ' ' })?.nome && campos({ nome: 'x'.repeat(81) })?.nome && campos({ alvo: '' })?.alvo);
    assert.ok(campos({ tipo: 'outra' })?.tipo && campos({ id: '1' })?.id);
  });
  it('a resposta "ajudou?" é opcional no registro e obrigatória ao avaliar', () => {
    assert.equal(campos({ ajudou: 'sim' }), null);
    assert.ok(campos({ ajudou: 'talvez' })?.ajudou);
    const { id } = pratica();
    assert.equal(validar(esquemasPraticas.avaliar, { id, ajudou: 'um_pouco' }).ok, true);
    assert.equal(validar(esquemasPraticas.avaliar, { id }).ok, false);
  });
  it('excluir pede um id', () => assert.equal(validar(esquemasPraticas.excluir, { id: 'x' }).ok, false));
});
