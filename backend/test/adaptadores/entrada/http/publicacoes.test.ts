import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarRoteador } from '../../../../src/adaptadores/entrada/http/roteador.ts';
import type { Papel } from '../../../../src/dominio/papeis/regras.ts';
import { configTeste, lerResposta, pedido } from '../../../support/conn.ts';
import { dadosPublicacao, usuario } from '../../../support/fabrica.ts';
import { depsFalsas, papeisFalsos } from '../../../support/fakes.ts';

const cookies = { mlv_at: 'at' };
const chamar = async (rota: string, corpo?: unknown, papel: Papel = 'admin') =>
  lerResposta(
    await criarRoteador(depsFalsas({ papeis: papeisFalsos({ [usuario().id]: papel }) }), configTeste())(pedido(rota, { cookies, corpo })),
  );
const id = crypto.randomUUID();

describe('rotas de publicações', () => {
  it('GET /publicacoes: as que estão no ar, para qualquer pessoa logada', async () => {
    const r = await chamar('/publicacoes', undefined, 'aluno');
    assert.deepEqual([r.status, r.corpo], [200, { prontas: [] }]);
  });
  it('GET /publicacoes/minhas e /admin/publicacoes devolvem a lista', async () => {
    assert.equal(((await chamar('/publicacoes/minhas', undefined, 'professor')).corpo?.publicacoes as unknown[]).length, 1);
    assert.equal(((await chamar('/admin/publicacoes?status=em_analise')).corpo?.publicacoes as unknown[]).length, 1);
    assert.equal((await chamar('/admin/publicacoes?status=x')).status, 400);
  });
  it('POST /publicacoes/enviar aceita 200 posturas e responde a publicação', async () => {
    const itens = Array.from({ length: 200 }, () => ({ pose: 'x'.repeat(100), duracao: 30 }));
    const r = await chamar('/publicacoes/enviar', dadosPublicacao({ itens }), 'professor');
    assert.deepEqual([r.status, (r.corpo?.publicacao as { status: string }).status], [200, 'em_analise']);
  });
  it('excluir, decidir e retirar', async () => {
    assert.deepEqual((await chamar('/publicacoes/excluir', { id })).corpo, { ok: true });
    assert.equal(
      ((await chamar('/admin/publicacoes/decidir', { id, versao: 1, aprovar: true })).corpo?.publicacao as { status: string }).status,
      'publicada',
    );
    assert.equal(
      ((await chamar('/admin/publicacoes/retirar', { id, mensagem: 'Com erro' })).corpo?.publicacao as { status: string }).status,
      'retirada',
    );
  });
  it('professor não decide: 403', async () =>
    assert.equal((await chamar('/admin/publicacoes/decidir', { id, versao: 1, aprovar: true }, 'professor')).status, 403));
});

describe('GET /admin/pendencias', () => {
  it('junta chamados e publicações; só admin', async () => {
    assert.deepEqual((await chamar('/admin/pendencias')).corpo, { chamados: 3, suspeitos: 1, publicacoes: 2 });
    assert.equal((await chamar('/admin/pendencias', undefined, 'professor')).status, 403);
  });
});
