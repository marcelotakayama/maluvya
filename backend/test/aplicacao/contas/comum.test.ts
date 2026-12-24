// Casos de uso das contas, com dublês nas portas (rodam em paralelo, sem banco nem rede).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as contas from '../../../src/aplicacao/contas/index.ts';
import { perfil } from '../../support/fabrica.ts';
import { depsFalsas, perfisFalsos } from '../../support/fakes.ts';

describe('dadosDaConta/2', () => {
  it('sem o aceite da versão vigente, o aceite fica pendente', async () => {
    const deps = depsFalsas({ perfis: perfisFalsos({ consentimentos: async () => [{ documento: 'termos', versao: '2020-01-01' }] }) });
    assert.deepEqual(await contas.dadosDaConta(deps, 'u'), { perfil: perfil(), aceitePendente: true });
  });
});
