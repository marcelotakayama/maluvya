// Rotas do histórico, pelo roteador, com pedidos em memória e dublês.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarRoteador } from '../../../../src/adaptadores/entrada/http/roteador.ts';
import { falha } from '../../../../src/dominio/compartilhado/resultado.ts';
import { configTeste, lerResposta, pedido } from '../../../support/conn.ts';
import { pratica, usuario } from '../../../support/fabrica.ts';
import { authFalso, depsFalsas, papeisFalsos, praticasFalsas } from '../../../support/fakes.ts';

const cookies = { mlv_at: 'at' };
const chamar = async (req: Request, deps = depsFalsas()) => lerResposta(await criarRoteador(deps, configTeste())(req));
const semSessao = () =>
  depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => falha({ status: 400 }) }) });

describe('rotas de /praticas', () => {
  it('GET devolve os dias e as últimas', async () => {
    const p = pratica();
    const r = await chamar(pedido('/praticas', { cookies }), depsFalsas({ praticas: praticasFalsas([p]) }));
    assert.deepEqual([r.status, r.corpo], [200, { dias: [p.dia], recentes: [p] }]);
  });
  it('registrar diz se guardou; dados inválidos: 400', async () => {
    const r = await chamar(pedido('/praticas/registrar', { cookies, corpo: pratica() }));
    assert.deepEqual([r.status, r.corpo], [200, { guardada: true }]);
    assert.equal((await chamar(pedido('/praticas/registrar', { cookies, corpo: {} }))).status, 400);
  });
  it('excluir e limpar respondem ok, no nome de quem pede', async () => {
    const d = depsFalsas();
    const { id } = pratica();
    assert.deepEqual((await chamar(pedido('/praticas/excluir', { cookies, corpo: { id } }), d)).corpo, { ok: true });
    assert.deepEqual((await chamar(pedido('/praticas/limpar', { cookies, corpo: {} }), d)).corpo, { ok: true });
    assert.deepEqual(d.praticas.chamadas[0], ['excluir', usuario().id, id]);
  });
  it('avaliar responde ok; o resumo é só do admin', async () => {
    const p = pratica();
    const d = depsFalsas({ praticas: praticasFalsas([p]), papeis: papeisFalsos({ [usuario().id]: 'admin' }) });
    assert.deepEqual((await chamar(pedido('/praticas/avaliar', { cookies, corpo: { id: p.id, ajudou: 'sim' } }), d)).corpo, { ok: true });
    assert.equal((await chamar(pedido('/admin/avaliacoes', { cookies }), d)).corpo?.sim, 2);
    assert.equal((await chamar(pedido('/admin/avaliacoes', { cookies }))).status, 403);
  });
  it('sem sessão: 401', async () => {
    assert.equal((await chamar(pedido('/praticas'), semSessao())).status, 401);
    for (const rota of ['registrar', 'avaliar', 'excluir', 'limpar'])
      assert.equal((await chamar(pedido(`/praticas/${rota}`, { corpo: {} }), semSessao())).status, 401, rota);
  });
});
