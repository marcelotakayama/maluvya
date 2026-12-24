import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarRoteador } from '../../../../src/adaptadores/entrada/http/roteador.ts';
import type { Papel } from '../../../../src/dominio/papeis/regras.ts';
import { falha } from '../../../../src/dominio/compartilhado/resultado.ts';
import { configTeste, lerResposta, pedido } from '../../../support/conn.ts';
import { pedidoChamado, situacao, usuario } from '../../../support/fabrica.ts';
import { authFalso, depsFalsas, papeisFalsos, suporteFalso } from '../../../support/fakes.ts';

const cookies = { mlv_at: 'at' };
const chamar = async (rota: string, corpo?: unknown, papel: Papel = 'aluno', sobre: Parameters<typeof depsFalsas>[0] = {}) =>
  lerResposta(
    await criarRoteador(
      depsFalsas({ papeis: papeisFalsos({ [usuario().id]: papel }), ...sobre }),
      configTeste(),
    )(pedido(rota, { cookies, corpo })),
  );
const id = crypto.randomUUID();

describe('rotas de suporte da pessoa', () => {
  it('lista e abre um chamado', async () => {
    assert.equal(((await chamar('/suporte/chamados')).corpo?.chamados as unknown[]).length, 1);
    assert.equal(((await chamar(`/suporte/chamado?id=${id}`)).corpo?.chamado as { id: string }).id, id);
    assert.equal((await chamar('/suporte/chamado')).status, 400);
  });
  it('anexos devolve id e endereço', async () => {
    assert.deepEqual(Object.keys((await chamar('/suporte/anexos', { nome: 'a.png', tipo: 'image/png', tamanho: 9 })).corpo!), [
      'id',
      'url',
    ]);
  });
  it('abrir aceita 4000 caracteres com acento; responder e resolver', async () => {
    assert.equal((await chamar('/suporte/abrir', pedidoChamado({ descricao: 'ação útil não '.repeat(280) }))).status, 200);
    assert.equal((await chamar('/suporte/responder', { id: crypto.randomUUID(), chamadoId: id, texto: 'oi' })).status, 200);
    assert.equal((await chamar('/suporte/resolver', { id })).status, 200);
  });
  it('acima do limite: 429', async () => {
    const r = await chamar('/suporte/abrir', pedidoChamado(), 'aluno', {
      suporte: suporteFalso({ situacao: async () => situacao({ ultimas24h: 5 }) }),
    });
    assert.deepEqual([r.status, r.corpo], [429, { erro: 'limite_chamados' }]);
  });
  it('sem sessão: 401', async () => {
    const auth = authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => falha({ status: 400 }) });
    assert.equal((await chamar('/suporte/chamados', undefined, 'aluno', { auth })).status, 401);
    assert.equal((await chamar('/suporte/abrir', pedidoChamado(), 'aluno', { auth })).status, 401);
  });
});

describe('rotas do atendimento', () => {
  it('lista com filtros, abre, responde, altera e suspende', async () => {
    assert.deepEqual(Object.keys((await chamar('/admin/chamados?status=aberto,spam&suspeitos=true', undefined, 'admin')).corpo!), [
      'chamados',
      'pagina',
      'temMais',
      'contagem',
    ]);
    assert.equal(((await chamar(`/admin/chamado?id=${id}`, undefined, 'admin')).corpo?.chamado as { id: string }).id, id);
    assert.equal(
      (await chamar('/admin/chamados/responder', { id: crypto.randomUUID(), chamadoId: id, texto: 'oi', interna: true }, 'admin')).status,
      200,
    );
    assert.equal((await chamar('/admin/chamados/alterar', { id, status: 'resolvido' }, 'admin')).status, 200);
    assert.deepEqual((await chamar('/admin/chamados/bloquear', { usuarioId: id, bloquear: true }, 'admin')).corpo, { ok: true });
  });
  it('filtros salvos', async () => {
    assert.deepEqual((await chamar('/admin/filtros', undefined, 'admin')).corpo, { filtros: [] });
    assert.deepEqual((await chamar('/admin/filtros/salvar', { id, nome: 'Meus', filtros: {} }, 'admin')).corpo, { ok: true });
    assert.deepEqual((await chamar('/admin/filtros/excluir', { id }, 'admin')).corpo, { ok: true });
  });
  it('professor também é barrado: 403', async () =>
    assert.equal((await chamar(`/admin/chamado?id=${id}`, undefined, 'professor')).status, 403));
});
