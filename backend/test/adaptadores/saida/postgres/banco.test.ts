import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bancoNoAr, comoPapel, emFila, type Banco } from '../../../../src/adaptadores/saida/postgres/banco.ts';
import { conectar, itComBanco } from '../../../support/banco.ts';
import { criarUsuario } from '../../../support/fabrica.ts';

describe('comoPapel/4', () => {
  itComBanco('troca o papel e o auth.uid() durante a função', async (tx) => {
    const id = '00000000-0000-4000-8000-0000000000aa';
    const [r] = await comoPapel(tx, 'authenticated', id, (t) => t`select current_user as papel, auth.uid() as uid`);
    assert.deepEqual({ ...r }, { papel: 'authenticated', uid: id });
  });

  itComBanco('sem usuário, auth.uid() é nulo', async (tx) => {
    const [r] = await comoPapel(tx, 'service_role', null, (t) => t`select current_user as papel, auth.uid() as uid`);
    assert.deepEqual({ ...r }, { papel: 'service_role', uid: null });
  });

  itComBanco('devolve o papel original dentro da transação externa', async (tx) => {
    await comoPapel(tx, 'authenticated', null, async () => null);
    const [r] = await tx`select current_user as papel, current_setting('request.jwt.claims', true) as claims`;
    assert.deepEqual({ ...r }, { papel: 'postgres', claims: '' });
  });

  itComBanco('a RLS vale: authenticated só vê o próprio perfil', async (tx) => {
    const ana = await criarUsuario(tx, { nome: 'Ana' });
    await criarUsuario(tx, { nome: 'Bia' });
    const linhas = await comoPapel(tx, 'authenticated', ana.id, (t) => t`select nome from public.perfis`);
    assert.deepEqual(
      linhas.map((l) => l.nome),
      ['Ana'],
    );
  });

  itComBanco('erro dentro da função desfaz só o savepoint e a transação externa segue', async (tx) => {
    await assert.rejects(
      comoPapel(tx, 'authenticated', null, (t) => t`select * from public.limites_auth`),
      { code: '42501' },
    );
    const [r] = await tx`select current_user as papel`;
    assert.equal(r?.papel, 'postgres');
  });

  it('fora de transação, abre e fecha a própria', async () => {
    const [r] = await comoPapel(conectar(), 'service_role', null, (t) => t`select current_user as papel`);
    assert.equal(r?.papel, 'service_role');
  });
});

describe('emFila/3', () => {
  const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));
  it('mesma chave: um por vez, na ordem, e quem espera não segura conexão', async () => {
    const sql = conectar();
    const chave = `teste:${crypto.randomUUID()}`;
    const passos: string[] = [];
    // Mais pedidos que as 4 conexões do pool.
    const rajada = Promise.all(
      [1, 2, 3, 4, 5, 6].map((n) =>
        emFila(sql, chave, async () => {
          passos.push(`entra ${n}`);
          await dormir(20);
          passos.push(`sai ${n}`);
          return n;
        }),
      ),
    );
    await dormir(30);
    await sql`select 1`;
    assert.ok(passos.length < 12, 'outra consulta passa antes de a rajada acabar');
    assert.deepEqual(await rajada, [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(
      passos,
      [1, 2, 3, 4, 5, 6].flatMap((n) => [`entra ${n}`, `sai ${n}`]),
    );
  });
  it('erro de um não trava os próximos', async () => {
    const chave = `teste:${crypto.randomUUID()}`;
    const ruim = emFila(conectar(), chave, () => Promise.reject(new Error('x')));
    const bom = emFila(conectar(), chave, async () => 'ok');
    await assert.rejects(ruim, /x/);
    assert.equal(await bom, 'ok');
  });
  it('a trava também vale para outra instância', async () => {
    const chave = `teste:${crypto.randomUUID()}`;
    const [l] = await emFila(
      conectar(),
      chave,
      () => conectar()<{ livre: boolean }[]>`select pg_try_advisory_xact_lock(hashtextextended(${chave}, 0)) as livre`,
    );
    assert.equal(l?.livre, false);
  });
});

describe('bancoNoAr/2', () => {
  itComBanco('true quando o banco responde', async (tx) => {
    assert.equal(await bancoNoAr(tx), true);
  });
  it('false quando a consulta falha ou passa do prazo', async () => {
    assert.equal(await bancoNoAr((() => Promise.reject(new Error('fora'))) as unknown as Banco), false);
    assert.equal(await bancoNoAr((() => new Promise(() => {})) as unknown as Banco, 10), false);
  });
});
