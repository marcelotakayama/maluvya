import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoPerfis } from '../../../../src/adaptadores/saida/postgres/repo-perfis.ts';
import { itComBanco } from '../../../support/banco.ts';
import { criarUsuario } from '../../../support/fabrica.ts';

describe('criarRepoPerfis/1 · ler', () => {
  itComBanco('lê o nome e as preferências do próprio perfil', async (tx) => {
    const ana = await criarUsuario(tx, { nome: 'Ana' });
    assert.deepEqual(await criarRepoPerfis(tx).ler(ana.id), { nome: 'Ana', preferencias: { versao: 1 }, papel: 'aluno' });
  });

  itComBanco('usuário sem perfil: null', async (tx) => {
    assert.equal(await criarRepoPerfis(tx).ler('00000000-0000-4000-8000-00000000dead'), null);
  });
});

describe('criarRepoPerfis/1 · atualizarNome', () => {
  itComBanco('troca o nome do próprio perfil', async (tx) => {
    const ana = await criarUsuario(tx, { nome: 'Ana' });
    const repo = criarRepoPerfis(tx);
    await repo.atualizarNome(ana.id, 'Ana Maria');
    assert.equal((await repo.ler(ana.id))?.nome, 'Ana Maria');
  });

  itComBanco('o banco recusa nome fora do formato, mesmo que a regra do backend falhe', async (tx) => {
    const ana = await criarUsuario(tx);
    await assert.rejects(criarRepoPerfis(tx).atualizarNome(ana.id, ' '.repeat(3)), { code: '23514' });
  });
});

describe('criarRepoPerfis/1 · RLS', () => {
  itComBanco('não altera o perfil de outra pessoa', async (tx) => {
    const ana = await criarUsuario(tx, { nome: 'Ana' });
    const bia = await criarUsuario(tx, { nome: 'Bia' });
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: ana.id })}, true)`;
    await tx`select set_config('role', 'authenticated', true)`;
    await tx`update public.perfis set nome = 'Invadido' where id = ${bia.id}`;
    await tx`reset role`;
    assert.equal((await criarRepoPerfis(tx).ler(bia.id))?.nome, 'Bia');
  });
});
