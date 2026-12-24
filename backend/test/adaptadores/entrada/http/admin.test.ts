// Rotas de administração, pelo roteador, com pedidos em memória e dublês.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarRoteador } from '../../../../src/adaptadores/entrada/http/roteador.ts';
import { falha } from '../../../../src/dominio/compartilhado/resultado.ts';
import type { Papel } from '../../../../src/dominio/papeis/regras.ts';
import { configTeste, lerResposta, pedido } from '../../../support/conn.ts';
import { usuario, usuarioListado } from '../../../support/fabrica.ts';
import { authFalso, depsFalsas, papeisFalsos, type DepsFalsas } from '../../../support/fakes.ts';

const EU = usuario().id;
const ALVO = '00000000-0000-4000-8000-0000000000bb';

const comPapel = (papel: Papel, sobre: Parameters<typeof depsFalsas>[0] = {}) =>
  depsFalsas({ papeis: papeisFalsos({ [EU]: papel }), ...sobre });
const chamar = async (req: Request, deps: DepsFalsas) => lerResposta(await criarRoteador(deps, configTeste())(req));

const semSessao = () => authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => falha({ status: 400 }) });

describe('GET /admin/resumo', () => {
  it('o admin recebe a visão geral', async () => {
    const r = await chamar(pedido('/admin/resumo', { cookies: { mlv_at: 'at' } }), comPapel('admin'));
    assert.deepEqual(
      { status: r.status, corpo: r.corpo },
      { status: 200, corpo: { total: 3, aluno: 1, professor: 1, admin: 1, novos7Dias: 2, pendentes: 4 } },
    );
  });
  it('professor recebe 403', async () => {
    const r = await chamar(pedido('/admin/resumo', { cookies: { mlv_at: 'at' } }), comPapel('professor'));
    assert.deepEqual({ status: r.status, corpo: r.corpo }, { status: 403, corpo: { erro: 'sem_permissao' } });
  });
  it('sem sessão: 401', async () => {
    const r = await chamar(pedido('/admin/resumo'), comPapel('admin', { auth: semSessao() }));
    assert.equal(r.status, 401);
  });
});

describe('GET /admin/usuarios', () => {
  it('o admin na web recebe a página de usuários', async () => {
    const r = await chamar(pedido('/admin/usuarios', { cookies: { mlv_at: 'at' } }), comPapel('admin'));
    assert.equal(r.status, 200);
    assert.deepEqual(r.corpo, { usuarios: [usuarioListado()], pagina: 1, temMais: false });
    assert.deepEqual(r.cookies, []);
  });

  it('o admin no nativo usa o Bearer', async () => {
    const r = await chamar(pedido('/admin/usuarios', { origem: null, bearer: 'at' }), comPapel('admin'));
    assert.equal(r.status, 200);
  });

  it('busca e página vêm da query string', async () => {
    const d = comPapel('admin');
    await chamar(pedido('/admin/usuarios?busca=bia&pagina=2&outra=x', { cookies: { mlv_at: 'at' } }), d);
    assert.deepEqual(d.papeis.chamadas.at(-1), ['listar', 'bia', 21, 20]);
  });

  it('página inválida: 400 com a mensagem do campo', async () => {
    const r = await chamar(pedido('/admin/usuarios?pagina=0', { cookies: { mlv_at: 'at' } }), comPapel('admin'));
    assert.deepEqual(
      { status: r.status, corpo: r.corpo },
      { status: 400, corpo: { erro: 'dados_invalidos', campos: { pagina: 'Página inválida.' } } },
    );
  });

  it('professor e aluno recebem 403', async () => {
    for (const papel of ['aluno', 'professor'] as const) {
      const r = await chamar(pedido('/admin/usuarios', { cookies: { mlv_at: 'at' } }), comPapel(papel));
      assert.deepEqual({ status: r.status, corpo: r.corpo }, { status: 403, corpo: { erro: 'sem_permissao' } }, papel);
    }
  });

  it('sem sessão: 401', async () => {
    const web = await chamar(pedido('/admin/usuarios'), comPapel('admin', { auth: semSessao() }));
    const nativoSemToken = await chamar(pedido('/admin/usuarios', { origem: null }), comPapel('admin'));
    const nativoInvalido = await chamar(pedido('/admin/usuarios', { origem: null, bearer: 'x' }), comPapel('admin', { auth: semSessao() }));
    for (const r of [web, nativoSemToken, nativoInvalido])
      assert.deepEqual({ status: r.status, corpo: r.corpo }, { status: 401, corpo: { erro: 'nao_autenticado' } });
  });

  it('na web, token vencido renova e regrava os cookies, mesmo quando recusa', async () => {
    const auth = authFalso({ usuarioDoToken: async () => falha({ status: 401 }) });
    const ok = await chamar(pedido('/admin/usuarios', { cookies: { mlv_at: 'velho', mlv_rt: 'rt' } }), comPapel('admin', { auth }));
    assert.equal(ok.status, 200);
    assert.equal(ok.cookies.length, 2);
    const recusa = await chamar(pedido('/admin/usuarios', { cookies: { mlv_at: 'velho', mlv_rt: 'rt' } }), comPapel('aluno', { auth }));
    assert.equal(recusa.status, 403);
    assert.equal(recusa.cookies.length, 2);
  });

  it('só GET', async () => {
    assert.equal((await chamar(pedido('/admin/usuarios', { corpo: {} }), comPapel('admin'))).status, 405);
  });
});

describe('POST /admin/usuarios/papel', () => {
  const trocar = (corpo: unknown, d: DepsFalsas, o: Parameters<typeof pedido>[1] = {}) =>
    chamar(pedido('/admin/usuarios/papel', { corpo, cookies: { mlv_at: 'at' }, ...o }), d);

  it('o admin troca o papel de outra pessoa', async () => {
    const d = comPapel('admin');
    const r = await trocar({ usuarioId: ALVO, papel: 'professor' }, d);
    assert.deepEqual(
      { status: r.status, corpo: r.corpo },
      { status: 200, corpo: { usuarioId: ALVO, papel: 'professor', anterior: 'aluno' } },
    );
    assert.deepEqual(d.papeis.chamadas.at(-1), ['trocar', EU, ALVO, 'professor']);
  });

  it('o admin no nativo', async () => {
    const r = await trocar({ usuarioId: ALVO, papel: 'admin' }, comPapel('admin'), { origem: null, cookies: undefined, bearer: 'at' });
    assert.equal(r.status, 200);
  });

  it('o próprio papel: 400', async () => {
    const r = await trocar({ usuarioId: EU, papel: 'aluno' }, comPapel('admin'));
    assert.deepEqual({ status: r.status, corpo: r.corpo }, { status: 400, corpo: { erro: 'proprio_papel' } });
  });

  it('usuário inexistente: 404', async () => {
    const d = depsFalsas({ papeis: papeisFalsos({ [EU]: 'admin' }, { trocar: async () => null }) });
    const r = await trocar({ usuarioId: ALVO, papel: 'aluno' }, d);
    assert.deepEqual({ status: r.status, corpo: r.corpo }, { status: 404, corpo: { erro: 'usuario_inexistente' } });
  });

  it('quem não é admin: 403', async () => {
    const r = await trocar({ usuarioId: ALVO, papel: 'admin' }, comPapel('professor'));
    assert.equal(r.status, 403);
  });

  it('corpo que não é JSON: 400', async () => {
    const r = await trocar('{x', comPapel('admin'));
    assert.deepEqual({ status: r.status, corpo: r.corpo }, { status: 400, corpo: { erro: 'dados_invalidos' } });
  });

  it('sem sessão: 401, sem ler o corpo', async () => {
    const r = await trocar({ usuarioId: ALVO, papel: 'admin' }, comPapel('admin', { auth: semSessao() }), { cookies: undefined });
    assert.equal(r.status, 401);
  });

  it('na web, token vencido renova e regrava os cookies', async () => {
    const auth = authFalso({ usuarioDoToken: async () => falha({ status: 401 }) });
    const r = await trocar({ usuarioId: ALVO, papel: 'professor' }, comPapel('admin', { auth }), {
      cookies: { mlv_at: 'velho', mlv_rt: 'rt' },
    });
    assert.equal(r.status, 200);
    assert.equal(r.cookies.length, 2);
  });
});
