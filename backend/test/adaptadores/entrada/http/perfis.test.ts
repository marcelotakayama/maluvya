// Rotas de perfil público, pelo roteador, com pedidos em memória e dublês.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarRoteador } from '../../../../src/adaptadores/entrada/http/roteador.ts';
import { falha } from '../../../../src/dominio/compartilhado/resultado.ts';
import { configTeste, lerResposta, pedido } from '../../../support/conn.ts';
import { meuPerfil, usuario } from '../../../support/fabrica.ts';
import { authFalso, depsFalsas, papeisFalsos, perfisPublicosFalsos } from '../../../support/fakes.ts';

const cookies = { mlv_at: 'at' };
const chamar = async (req: Request, deps = depsFalsas()) => lerResposta(await criarRoteador(deps, configTeste())(req));
const semSessao = () =>
  depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => falha({ status: 400 }) }) });

const { id } = meuPerfil();

describe('rotas de /perfis', () => {
  it('GET /perfis?id= mostra um perfil; inexistente: 404', async () => {
    const r = await chamar(pedido(`/perfis?id=${id}`, { cookies }));
    assert.deepEqual([r.status, (r.corpo?.perfil as { nome: string }).nome], [200, 'Paula']);
    const nenhum = depsFalsas({ perfisPublicos: perfisPublicosFalsos({ ler: async () => null }) });
    assert.equal((await chamar(pedido(`/perfis?id=${id}`, { cookies }), nenhum)).status, 404);
  });
  it('/perfis/meu e /perfis/salvar devolvem o próprio', async () => {
    assert.deepEqual((await chamar(pedido('/perfis/meu', { cookies }))).corpo, { perfil: meuPerfil() });
    const corpo = { nome: 'Bia', apresentacao: '', visivel: true };
    assert.deepEqual((await chamar(pedido('/perfis/salvar', { cookies, corpo }))).corpo, { perfil: meuPerfil(corpo) });
    assert.equal((await chamar(pedido('/perfis/salvar', { cookies, corpo: {} }))).status, 400);
  });
  it('/admin/perfis/ocultar: só admin', async () => {
    const corpo = { id, oculto: true };
    assert.equal((await chamar(pedido('/admin/perfis/ocultar', { cookies, corpo }))).status, 403);
    const admin = depsFalsas({ papeis: papeisFalsos({ [usuario().id]: 'admin' }) });
    assert.deepEqual((await chamar(pedido('/admin/perfis/ocultar', { cookies, corpo }), admin)).corpo, { ok: true });
  });
  it('sem sessão: 401', async () => {
    for (const req of [
      pedido(`/perfis?id=${id}`),
      pedido('/perfis/meu'),
      pedido('/perfis/salvar', { corpo: {} }),
      pedido('/admin/perfis/ocultar', { corpo: {} }),
    ])
      assert.equal((await chamar(req, semSessao())).status, 401, req.url);
  });
});
