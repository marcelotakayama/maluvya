// Rotas de favoritos, pelo roteador, com pedidos em memória e dublês.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarRoteador } from '../../../../src/adaptadores/entrada/http/roteador.ts';
import { falha } from '../../../../src/dominio/compartilhado/resultado.ts';
import { configTeste, lerResposta, pedido } from '../../../support/conn.ts';
import { usuario } from '../../../support/fabrica.ts';
import { authFalso, depsFalsas, favoritosFalsos } from '../../../support/fakes.ts';

const cookies = { mlv_at: 'at' };
const GATO = { tipo: 'postura', id: 'gato', favorito: true };
const chamar = async (req: Request, deps = depsFalsas()) => lerResposta(await criarRoteador(deps, configTeste())(req));

describe('GET /favoritos', () => {
  it('devolve os favoritos de quem pede', async () => {
    const d = depsFalsas({ favoritos: favoritosFalsos({ posturas: ['gato'] }) });
    const r = await chamar(pedido('/favoritos', { cookies }), d);
    assert.deepEqual([r.status, r.corpo], [200, { favoritos: { posturas: ['gato'], prontas: [] } }]);
    assert.deepEqual(d.favoritos.chamadas, [['listar', usuario().id]]);
  });
});

describe('POST /favoritos/salvar', () => {
  it('marca e responde ok', async () => {
    const r = await chamar(pedido('/favoritos/salvar', { cookies, corpo: GATO }));
    assert.deepEqual([r.status, r.corpo], [200, { ok: true }]);
  });
  it('conta no limite: 409', async () => {
    const d = depsFalsas({ favoritos: favoritosFalsos({}, { quantos: async () => 500 }) });
    const r = await chamar(pedido('/favoritos/salvar', { cookies, corpo: GATO }), d);
    assert.deepEqual([r.status, r.corpo], [409, { erro: 'limite_favoritos' }]);
  });
  it('dados inválidos: 400', async () => {
    assert.equal((await chamar(pedido('/favoritos/salvar', { cookies, corpo: { tipo: 'x' } }))).status, 400);
  });
});

describe('rotas de favoritos sem sessão', () => {
  it('respondem 401', async () => {
    const deps = () =>
      depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => falha({ status: 400 }) }) });
    assert.equal((await chamar(pedido('/favoritos'), deps())).status, 401);
    assert.equal((await chamar(pedido('/favoritos/salvar', { corpo: GATO }), deps())).status, 401);
  });
});
