// Rotas de sequências, pelo roteador, com pedidos em memória e dublês.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarRoteador } from '../../../../src/adaptadores/entrada/http/roteador.ts';
import { falha } from '../../../../src/dominio/compartilhado/resultado.ts';
import { configTeste, lerResposta, pedido } from '../../../support/conn.ts';
import { dadosSequencia, sequencia, usuario } from '../../../support/fabrica.ts';
import { authFalso, depsFalsas, papeisFalsos, sequenciasFalsas } from '../../../support/fakes.ts';

const cookies = { mlv_at: 'at' };
const chamar = async (req: Request, deps = depsFalsas()) => lerResposta(await criarRoteador(deps, configTeste())(req));
const semSessao = () =>
  depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => falha({ status: 400 }) }) });

describe('GET /sequencias', () => {
  it('devolve as sequências de quem pede', async () => {
    const s = sequencia();
    const d = depsFalsas({ sequencias: sequenciasFalsas([s]) });
    const r = await chamar(pedido('/sequencias', { cookies }), d);
    assert.deepEqual([r.status, r.corpo], [200, { sequencias: [s] }]);
    assert.deepEqual(d.sequencias.chamadas, [['listar', usuario().id]]);
  });
  it('funciona no nativo, com Bearer', async () => {
    assert.equal((await chamar(pedido('/sequencias', { origem: null, bearer: 'at' }))).status, 200);
  });
});

describe('POST /sequencias/salvar', () => {
  it('salva e devolve a sequência', async () => {
    const corpo = dadosSequencia();
    const r = await chamar(pedido('/sequencias/salvar', { cookies, corpo }));
    assert.equal(r.status, 200);
    assert.equal((r.corpo?.sequencia as { id: string }).id, corpo.id);
  });
  it('aceita 200 posturas com nomes longos (mais que os 8 KB dos formulários)', async () => {
    const corpo = dadosSequencia({ itens: Array.from({ length: 200 }, () => ({ pose: 'x'.repeat(100), duracao: 1800 })) });
    assert.equal((await chamar(pedido('/sequencias/salvar', { cookies, corpo }))).status, 200);
  });
  it('corpo acima do teto: 413', async () => {
    assert.equal((await chamar(pedido('/sequencias/salvar', { cookies, corpo: { nome: 'x'.repeat(70_000) } }))).status, 413);
  });
  it('dados inválidos: 400 com a mensagem do campo', async () => {
    const r = await chamar(pedido('/sequencias/salvar', { cookies, corpo: dadosSequencia({ nome: '' }) }));
    assert.deepEqual([r.status, r.corpo], [400, { erro: 'dados_invalidos', campos: { nome: 'Dê um nome para a sequência.' } }]);
  });
  it('conta no limite: 409', async () => {
    const d = depsFalsas({ sequencias: sequenciasFalsas([], { quantas: async () => 200 }) });
    const r = await chamar(pedido('/sequencias/salvar', { cookies, corpo: dadosSequencia() }), d);
    assert.deepEqual([r.status, r.corpo], [409, { erro: 'limite_sequencias' }]);
  });
});

describe('POST /sequencias/excluir', () => {
  it('exclui e responde ok', async () => {
    const r = await chamar(pedido('/sequencias/excluir', { cookies, corpo: { id: crypto.randomUUID() } }));
    assert.deepEqual([r.status, r.corpo], [200, { ok: true }]);
  });
  it('id inválido: 400; corpo que não é JSON: 400', async () => {
    assert.equal((await chamar(pedido('/sequencias/excluir', { cookies, corpo: { id: 'x' } }))).status, 400);
    assert.equal((await chamar(pedido('/sequencias/excluir', { cookies, corpo: '{' }))).status, 400);
  });
});

describe('rotas de sequências sem sessão', () => {
  it('respondem 401', async () => {
    assert.equal((await chamar(pedido('/sequencias'), semSessao())).status, 401);
    assert.equal((await chamar(pedido('/sequencias/salvar', { corpo: dadosSequencia() }), semSessao())).status, 401);
    assert.equal((await chamar(pedido('/sequencias/excluir', { corpo: { id: 'x' } }), semSessao())).status, 401);
  });
});

describe('link da sequência', () => {
  const professor = () => depsFalsas({ papeis: papeisFalsos({ [usuario().id]: 'professor' }) });
  it('professor liga e recebe o código; aluno não liga', async () => {
    const corpo = { id: crypto.randomUUID(), ativo: true };
    const r = await chamar(pedido('/sequencias/link', { cookies, corpo }), professor());
    assert.deepEqual([r.status, typeof r.corpo?.link], [200, 'string']);
    assert.equal((await chamar(pedido('/sequencias/link', { cookies, corpo }))).status, 403);
  });
  it('quem tem o código vê a sequência; código que não vale: 404', async () => {
    const sequencia = { nome: 'Aula', itens: [{ pose: 'gato', duracao: null }], descanso: null, autor: 'Paula', autorPerfil: null };
    const d = depsFalsas({ sequencias: sequenciasFalsas([], { peloLink: async () => sequencia }) });
    const rota = `/sequencias/compartilhada?codigo=${crypto.randomUUID()}`;
    assert.deepEqual((await chamar(pedido(rota, { cookies }), d)).corpo, { sequencia });
    assert.equal((await chamar(pedido(rota, { cookies }))).status, 404);
    assert.equal((await chamar(pedido(rota), semSessao())).status, 401);
  });
});
