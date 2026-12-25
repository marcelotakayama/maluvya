import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  definirPapelPeloSistema,
  exigirPapel,
  listarUsuarios,
  removerDuasEtapasPeloSistema,
  resumo,
  trocarPapel,
} from '../../../src/aplicacao/papeis/index.ts';
import { POR_PAGINA } from '../../../src/dominio/papeis/regras.ts';
import { usuarioListado } from '../../support/fabrica.ts';
import { depsPapeisFalsas } from '../../support/fakes.ts';

const ADM = '00000000-0000-4000-8000-0000000000aa';
const ALVO = '00000000-0000-4000-8000-0000000000bb';

describe('exigirPapel/3', () => {
  it('devolve o papel de quem alcança o mínimo', async () => {
    const deps = depsPapeisFalsas({ [ADM]: 'admin' });
    assert.deepEqual(await exigirPapel(deps, ADM, 'professor'), { ok: true, valor: 'admin' });
    assert.deepEqual(deps.papeis.chamadas, [['papelDe', ADM]]);
  });
  it('recusa quem não alcança o mínimo', async () => {
    const deps = depsPapeisFalsas({ [ADM]: 'professor' });
    assert.deepEqual(await exigirPapel(deps, ADM, 'admin'), { ok: false, erro: { codigo: 'sem_permissao' } });
  });
  it('admin sem as duas etapas nesta sessão não passa; professor não precisa delas', async () => {
    const fraca = { ...depsPapeisFalsas({ [ADM]: 'admin', [ALVO]: 'professor' }), segundoFator: false };
    for (const minimo of ['professor', 'admin'] as const) {
      assert.deepEqual(await exigirPapel(fraca, ADM, minimo), { ok: false, erro: { codigo: 'segundo_fator' } });
    }
    assert.deepEqual(await exigirPapel(fraca, ALVO, 'professor'), { ok: true, valor: 'professor' });
  });
  it('recusa quem não tem perfil', async () => {
    const deps = depsPapeisFalsas({}, { papelDe: async () => null });
    assert.deepEqual(await exigirPapel(deps, ADM, 'aluno'), { ok: false, erro: { codigo: 'sem_permissao' } });
  });
});

describe('resumo/2', () => {
  it('o admin recebe a visão geral das contas', async () => {
    const deps = depsPapeisFalsas({ [ADM]: 'admin' });
    assert.deepEqual(await resumo(deps, ADM), {
      ok: true,
      valor: { total: 3, aluno: 1, professor: 1, admin: 1, novos7Dias: 2, pendentes: 4 },
    });
  });
  it('quem não é admin não vê, e o banco nem é consultado', async () => {
    const deps = depsPapeisFalsas({ [ADM]: 'professor' });
    assert.deepEqual(await resumo(deps, ADM), { ok: false, erro: { codigo: 'sem_permissao' } });
    assert.equal(
      deps.papeis.chamadas.some(([m]) => m === 'resumo'),
      false,
    );
  });
});

describe('listarUsuarios/3', () => {
  it('o admin recebe a primeira página, sem próxima', async () => {
    const deps = depsPapeisFalsas({ [ADM]: 'admin' });
    const r = await listarUsuarios(deps, ADM, {});
    assert.deepEqual(r, { ok: true, valor: { usuarios: [usuarioListado()], pagina: 1, temMais: false } });
    assert.deepEqual(deps.papeis.chamadas[1], ['listar', '', POR_PAGINA + 1, 0]);
  });
  it('pede um a mais para saber se há próxima página e devolve só a página', async () => {
    const muitos = Array.from({ length: POR_PAGINA + 1 }, (_, i) => usuarioListado({ email: `u${i}@example.com` }));
    const deps = depsPapeisFalsas({ [ADM]: 'admin' }, { listar: async () => muitos });
    const r = await listarUsuarios(deps, ADM, { busca: 'u', pagina: '2' });
    assert.equal(r.ok && r.valor.usuarios.length, POR_PAGINA);
    assert.equal(r.ok && r.valor.temMais, true);
    assert.equal(r.ok && r.valor.pagina, 2);
    assert.deepEqual(deps.papeis.chamadas[1], ['listar', 'u', POR_PAGINA + 1, POR_PAGINA]);
  });
  it('quem não é admin não lista, e nem a entrada é olhada', async () => {
    const deps = depsPapeisFalsas({ [ADM]: 'professor' });
    assert.deepEqual(await listarUsuarios(deps, ADM, { pagina: 'x' }), { ok: false, erro: { codigo: 'sem_permissao' } });
    assert.equal(deps.papeis.chamadas.length, 1);
  });
  it('entrada inválida volta com a mensagem do campo', async () => {
    const deps = depsPapeisFalsas({ [ADM]: 'admin' });
    assert.deepEqual(await listarUsuarios(deps, ADM, { pagina: '0' }), {
      ok: false,
      erro: { codigo: 'dados_invalidos', campos: { pagina: 'Página inválida.' } },
    });
  });
});

describe('trocarPapel/3', () => {
  it('o admin troca o papel de outra pessoa e recebe o anterior', async () => {
    const deps = depsPapeisFalsas({ [ADM]: 'admin' });
    const r = await trocarPapel(deps, ADM, { usuarioId: ALVO, papel: 'professor' });
    assert.deepEqual(r, { ok: true, valor: { usuarioId: ALVO, papel: 'professor', anterior: 'aluno' } });
    assert.deepEqual(deps.papeis.chamadas.at(-1), ['trocar', ADM, ALVO, 'professor']);
  });
  it('aluno e professor não trocam papéis', async () => {
    for (const papel of ['aluno', 'professor'] as const) {
      const deps = depsPapeisFalsas({ [ADM]: papel });
      assert.deepEqual(await trocarPapel(deps, ADM, { usuarioId: ALVO, papel: 'admin' }), { ok: false, erro: { codigo: 'sem_permissao' } });
      assert.equal(
        deps.papeis.chamadas.some(([m]) => m === 'trocar'),
        false,
      );
    }
  });
  it('o admin não troca o próprio papel', async () => {
    const deps = depsPapeisFalsas({ [ADM]: 'admin' });
    assert.deepEqual(await trocarPapel(deps, ADM, { usuarioId: ADM, papel: 'aluno' }), { ok: false, erro: { codigo: 'proprio_papel' } });
    assert.equal(
      deps.papeis.chamadas.some(([m]) => m === 'trocar'),
      false,
    );
  });
  it('entrada inválida não chega ao banco', async () => {
    const deps = depsPapeisFalsas({ [ADM]: 'admin' });
    const r = await trocarPapel(deps, ADM, { usuarioId: ALVO, papel: 'root' });
    assert.equal(!r.ok && r.erro.codigo, 'dados_invalidos');
    assert.equal(
      deps.papeis.chamadas.some(([m]) => m === 'trocar'),
      false,
    );
  });
  it('usuário inexistente', async () => {
    for (const recusa of ['ultimo_admin', 'sem_permissao'] as const) {
      const d = depsPapeisFalsas({ [ADM]: 'admin' }, { trocar: async () => recusa });
      const r = await trocarPapel(d, ADM, { usuarioId: ALVO, papel: 'aluno' });
      assert.deepEqual(r, { ok: false, erro: { codigo: recusa } });
    }
    const deps = depsPapeisFalsas({ [ADM]: 'admin' }, { trocar: async () => null });
    assert.deepEqual(await trocarPapel(deps, ADM, { usuarioId: ALVO, papel: 'admin' }), {
      ok: false,
      erro: { codigo: 'usuario_inexistente' },
    });
  });
});

describe('definirPapelPeloSistema/3', () => {
  it('acha pelo e-mail e troca como sistema (por = null)', async () => {
    const deps = depsPapeisFalsas({}, { porEmail: async () => usuarioListado({ id: ALVO, email: 'bia@example.com' }) });
    assert.deepEqual(await definirPapelPeloSistema(deps, 'Bia@Example.com', 'admin'), {
      ok: true,
      valor: { usuarioId: ALVO, email: 'bia@example.com', papel: 'admin', anterior: 'aluno' },
    });
    assert.deepEqual(deps.papeis.chamadas, [
      ['porEmail', 'Bia@Example.com'],
      ['trocar', null, ALVO, 'admin'],
    ]);
  });
  it('e-mail sem conta', async () => {
    const deps = depsPapeisFalsas({}, { porEmail: async () => null });
    assert.deepEqual(await definirPapelPeloSistema(deps, 'x@example.com', 'admin'), { ok: false, erro: { codigo: 'usuario_inexistente' } });
  });
  it('conta apagada entre a busca e a troca', async () => {
    const deps = depsPapeisFalsas({}, { trocar: async () => null });
    assert.deepEqual(await definirPapelPeloSistema(deps, 'x@example.com', 'admin'), { ok: false, erro: { codigo: 'usuario_inexistente' } });
  });
});

describe('removerDuasEtapasPeloSistema/2', () => {
  it('remove, ou avisa que a conta não existe', async () => {
    assert.deepEqual(await removerDuasEtapasPeloSistema(depsPapeisFalsas(), 'a@example.com'), { ok: true, valor: null });
    assert.deepEqual(await removerDuasEtapasPeloSistema(depsPapeisFalsas({}, { removerDuasEtapas: async () => false }), 'a@example.com'), {
      ok: false,
      erro: { codigo: 'usuario_inexistente' },
    });
  });
});
