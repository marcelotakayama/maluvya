import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { esquemaAnotacao } from '../../../src/dominio/anotacoes/regras.ts';
import { validar } from '../../../src/dominio/contas/regras.ts';

describe('esquemaAnotacao', () => {
  it('tira os espaços das pontas; vazio é aceito (apaga)', () => {
    assert.deepEqual(validar(esquemaAnotacao, { pose: 'gato', texto: ' Usar bloco. ' }), {
      ok: true,
      valor: { pose: 'gato', texto: 'Usar bloco.' },
    });
    assert.equal(validar(esquemaAnotacao, { pose: 'gato', texto: '  ' }).ok, true);
  });
  it('recusa texto longo, ausente ou postura fora do formato', () => {
    for (const d of [{ pose: 'gato', texto: 'x'.repeat(501) }, { pose: 'gato' }, { pose: 'Gato!', texto: 'oi' }])
      assert.equal(validar(esquemaAnotacao, d).ok, false, JSON.stringify(d).slice(0, 40));
  });
});
