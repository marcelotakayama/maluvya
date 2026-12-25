import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoPapeis } from '../../../../src/adaptadores/saida/postgres/repo-papeis.ts';
import { itComBanco } from '../../../support/banco.ts';
import { criarUsuario, emailNovo } from '../../../support/fabrica.ts';

const NINGUEM = '00000000-0000-4000-8000-00000000dead';

describe('criarRepoPapeis/1 · papelDe', () => {
  itComBanco('todo usuário novo é aluno', async (tx) => {
    const ana = await criarUsuario(tx);
    assert.equal(await criarRepoPapeis(tx).papelDe(ana.id), 'aluno');
  });
  itComBanco('quem não tem perfil fica sem papel', async (tx) => {
    assert.equal(await criarRepoPapeis(tx).papelDe(NINGUEM), null);
  });
});

describe('criarRepoPapeis/1 · trocar', () => {
  itComBanco('troca, devolve o anterior e registra quem trocou', async (tx) => {
    const repo = criarRepoPapeis(tx);
    const adm = await criarUsuario(tx);
    const bia = await criarUsuario(tx);
    await repo.trocar(null, adm.id, 'admin');
    assert.equal(await repo.trocar(adm.id, bia.id, 'professor'), 'aluno');
    assert.equal(await repo.papelDe(bia.id), 'professor');
    const [t] = await tx`select de::text, para::text, por from public.trocas_papel where usuario_id = ${bia.id}`;
    assert.deepEqual({ ...t }, { de: 'aluno', para: 'professor', por: adm.id });
  });
  itComBanco('o sistema troca sem autor', async (tx) => {
    const bia = await criarUsuario(tx);
    assert.equal(await criarRepoPapeis(tx).trocar(null, bia.id, 'admin'), 'aluno');
    const [t] = await tx`select por from public.trocas_papel where usuario_id = ${bia.id}`;
    assert.equal(t?.por, null);
  });
  itComBanco('quem deixou de ser admin enquanto esperava não troca ninguém', async (tx) => {
    const repo = criarRepoPapeis(tx);
    const [ex, bia] = [await criarUsuario(tx), await criarUsuario(tx)];
    assert.equal(await repo.trocar(ex.id, bia.id, 'admin'), 'sem_permissao');
    assert.equal(await repo.papelDe(bia.id), 'aluno');
  });
  itComBanco('o último admin não é rebaixado, nem pelo sistema', async (tx) => {
    const repo = criarRepoPapeis(tx);
    const ana = await criarUsuario(tx);
    await repo.trocar(null, ana.id, 'admin');
    await tx`update public.perfis set papel = 'aluno' where papel = 'admin' and id <> ${ana.id}`;
    assert.equal(await repo.trocar(null, ana.id, 'aluno'), 'ultimo_admin');
    assert.equal(await repo.papelDe(ana.id), 'admin');
  });
  itComBanco('outro erro do banco não vira regra', async (tx) => {
    const ana = await criarUsuario(tx);
    await assert.rejects(criarRepoPapeis(tx).trocar(ana.id, ana.id, 'admin'), /proprio_papel/);
  });
  itComBanco('usuário inexistente devolve null', async (tx) => {
    assert.equal(await criarRepoPapeis(tx).trocar(null, NINGUEM, 'admin'), null);
  });
});

describe('criarRepoPapeis/1 · resumo', () => {
  itComBanco('conta confirmadas por papel e na semana, e as pendentes à parte', async (tx) => {
    const repo = criarRepoPapeis(tx);
    const antes = await repo.resumo();
    const bia = await criarUsuario(tx);
    await criarUsuario(tx);
    await tx`update auth.users set email_confirmed_at = now() where id = ${bia.id}`;
    await repo.trocar(null, bia.id, 'professor');
    const depois = await repo.resumo();
    assert.deepEqual(Object.fromEntries(Object.entries(depois).map(([k, v]) => [k, v - antes[k as keyof typeof antes]])), {
      total: 1,
      aluno: 0,
      professor: 1,
      admin: 0,
      novos7Dias: 1,
      pendentes: 1,
    });
    assert.equal(typeof depois.total, 'number');
  });
});

describe('criarRepoPapeis/1 · listar e porEmail', () => {
  itComBanco('acha pelo trecho do e-mail, com nome, papel e data', async (tx) => {
    const email = emailNovo('busca-papel');
    const bia = await criarUsuario(tx, { nome: 'Bia', email });
    const lista = await criarRepoPapeis(tx).listar('BUSCA-PAPEL', 10, 0);
    assert.equal(lista.length, 1);
    assert.deepEqual(
      { ...lista[0], criadoEm: typeof lista[0]?.criadoEm },
      { id: bia.id, email, nome: 'Bia', papel: 'aluno', criadoEm: 'string', confirmado: false },
    );
  });
  itComBanco('respeita limite e deslocamento', async (tx) => {
    const repo = criarRepoPapeis(tx);
    for (let i = 0; i < 3; i++) await criarUsuario(tx, { email: emailNovo('pagina-papel') });
    assert.equal((await repo.listar('pagina-papel', 2, 0)).length, 2);
    assert.equal((await repo.listar('pagina-papel', 2, 2)).length, 1);
  });
  itComBanco('busca exata por e-mail', async (tx) => {
    const email = emailNovo('exato');
    const bia = await criarUsuario(tx, { email });
    const repo = criarRepoPapeis(tx);
    assert.deepEqual(await repo.porEmail(email.toUpperCase()), {
      id: bia.id,
      email,
      nome: 'Ana Teste',
      papel: 'aluno',
      criadoEm: (await repo.porEmail(email))?.criadoEm,
      confirmado: false,
    });
    assert.equal(await repo.porEmail('ninguem-aqui@example.com'), null);
  });
});

describe('criarRepoPapeis/1 · removerDuasEtapas', () => {
  itComBanco('apaga o autenticador e as sessões da conta', async (tx) => {
    const ana = await criarUsuario(tx);
    await tx`insert into auth.sessions (id, user_id) values (gen_random_uuid(), ${ana.id})`;
    await tx`insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at) values (gen_random_uuid(), ${ana.id}, 'totp', 'verified', now(), now())`;
    assert.equal(await criarRepoPapeis(tx).removerDuasEtapas(ana.email.toUpperCase()), true);
    const [l] =
      await tx`select (select count(*) from auth.mfa_factors where user_id = ${ana.id})::int as fatores, (select count(*) from auth.sessions where user_id = ${ana.id})::int as sessoes`;
    assert.deepEqual({ ...l }, { fatores: 0, sessoes: 0 });
  });
  itComBanco('conta inexistente', async (tx) => assert.equal(await criarRepoPapeis(tx).removerDuasEtapas(emailNovo()), false));
});
