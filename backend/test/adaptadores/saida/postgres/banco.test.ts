import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bancoNoAr, comoPapel, type Banco } from '../../../../src/adaptadores/saida/postgres/banco.ts';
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

describe('bancoNoAr/2', () => {
  itComBanco('true quando o banco responde', async (tx) => {
    assert.equal(await bancoNoAr(tx), true);
  });
  it('false quando a consulta falha ou passa do prazo', async () => {
    assert.equal(await bancoNoAr((() => Promise.reject(new Error('fora'))) as unknown as Banco), false);
    assert.equal(await bancoNoAr((() => new Promise(() => {})) as unknown as Banco, 10), false);
  });
});
