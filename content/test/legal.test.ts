import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PRIVACIDADE, TERMOS } from '../src/legal.ts';

describe('documentos legais', () => {
  for (const d of [TERMOS, PRIVACIDADE]) {
    it(`${d.titulo}: versão no formato do banco, contato presente e nenhuma seção vazia`, () => {
      assert.match(d.versao, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(JSON.stringify(d).includes('{contato}'));
      for (const s of d.secoes) assert.ok(s.titulo && s.paragrafos.length > 0 && s.paragrafos.every(Boolean), s.titulo);
    });
  }
});
