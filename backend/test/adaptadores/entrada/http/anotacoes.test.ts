// Rotas de anotações, pelo roteador, com pedidos em memória e dublês.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarRoteador } from '../../../../src/adaptadores/entrada/http/roteador.ts';
import { falha } from '../../../../src/dominio/compartilhado/resultado.ts';
import { configTeste, lerResposta, pedido } from '../../../support/conn.ts';
import { anotacoesFalsas, authFalso, depsFalsas } from '../../../support/fakes.ts';

const cookies = { mlv_at: 'at' };
const GATO = { pose: 'gato', texto: 'Usar bloco.' };
const chamar = async (req: Request, deps = depsFalsas()) => lerResposta(await criarRoteador(deps, configTeste())(req));

describe('rotas de /anotacoes', () => {
  it('GET devolve as de quem pede', async () => {
    const r = await chamar(pedido('/anotacoes', { cookies }), depsFalsas({ anotacoes: anotacoesFalsas([GATO]) }));
    assert.deepEqual([r.status, r.corpo], [200, { anotacoes: [GATO] }]);
  });
  it('salvar responde ok; dados inválidos: 400', async () => {
    assert.deepEqual((await chamar(pedido('/anotacoes/salvar', { cookies, corpo: GATO }))).corpo, { ok: true });
    assert.equal((await chamar(pedido('/anotacoes/salvar', { cookies, corpo: {} }))).status, 400);
  });
  it('sem sessão: 401', async () => {
    const deps = depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }) }) });
    assert.equal((await chamar(pedido('/anotacoes'), deps)).status, 401);
  });
});
