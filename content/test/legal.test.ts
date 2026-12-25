import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { legal, PRIVACIDADE, TERMOS } from '../src/legal.ts';

describe('documentos legais', () => {
  for (const d of [TERMOS, PRIVACIDADE]) {
    it(`${d.titulo}: versão no formato do banco, contato presente e nenhuma seção vazia`, () => {
      assert.match(d.versao, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(JSON.stringify(d).includes('{contato}'));
      for (const s of d.secoes) assert.ok(s.titulo && s.paragrafos.length > 0 && s.paragrafos.every(Boolean), s.titulo);
    });
  }
});

describe('legal/1', () => {
  it('português: o original, sem aviso', () => assert.deepEqual(legal('pt'), { termos: TERMOS, privacidade: PRIVACIDADE }));
  for (const idioma of ['en', 'es'] as const)
    it(`${idioma}: mesma versão, mesmas seções e parágrafos, contato no mesmo lugar e aviso de tradução`, () => {
      const l = legal(idioma);
      for (const [traduzido, original] of [
        [l.termos, TERMOS],
        [l.privacidade, PRIVACIDADE],
      ] as const) {
        const forma = (d: typeof TERMOS) => d.secoes.map((s) => s.paragrafos.map((p) => p.includes('{contato}')));
        assert.equal(traduzido.versao, original.versao);
        assert.deepEqual(forma(traduzido), forma(original));
        assert.ok(traduzido.aviso);
        assert.notEqual(traduzido.titulo, original.titulo);
      }
    });
});
