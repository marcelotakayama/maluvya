import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoPerfis } from '../../../../src/adaptadores/saida/postgres/repo-perfis.ts';
import { DOCUMENTOS_VIGENTES } from '../../../../src/dominio/contas/regras.ts';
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

describe('criarRepoPerfis/1 · mudarPreferencias', () => {
  itComBanco('muda o que veio e deixa o resto', async (tx) => {
    const ana = await criarUsuario(tx, { nome: 'Ana' });
    const repo = criarRepoPerfis(tx);
    await repo.mudarPreferencias(ana.id, { objetivos: ['costas'], tempo: 10 });
    await repo.mudarPreferencias(ana.id, { tempo: null, historico: true });
    assert.deepEqual((await repo.ler(ana.id))?.preferencias, { versao: 1, objetivos: ['costas'], tempo: null, historico: true });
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

describe('criarRepoPerfis/1 · consentimentos e registrarAceite', () => {
  itComBanco('o cadastro já traz os vigentes; aceitar de novo não duplica nem falha', async (tx) => {
    const ana = await criarUsuario(tx);
    const repo = criarRepoPerfis(tx);
    await repo.registrarAceite(ana.id, DOCUMENTOS_VIGENTES);
    assert.deepEqual(await repo.consentimentos(ana.id), DOCUMENTOS_VIGENTES);
  });

  itComBanco('grava uma versão nova só para quem aceitou', async (tx) => {
    const ana = await criarUsuario(tx);
    const bia = await criarUsuario(tx);
    const repo = criarRepoPerfis(tx);
    await repo.registrarAceite(ana.id, [{ documento: 'termos', versao: '2099-01-01' }]);
    assert.equal((await repo.consentimentos(ana.id)).length, 3);
    assert.equal((await repo.consentimentos(bia.id)).length, 2);
  });
});

describe('criarRepoPerfis/1 · exportar', () => {
  itComBanco('traz a conta, o perfil e os consentimentos da própria pessoa', async (tx) => {
    const ana = await criarUsuario(tx, { nome: 'Ana' });
    const d = (await criarRepoPerfis(tx).exportar(ana.id)) as {
      conta: { email: string };
      perfil: { nome: string };
      consentimentos: unknown[];
    };
    assert.deepEqual([d.conta.email, d.perfil.nome, d.consentimentos.length], [ana.email, 'Ana', 2]);
  });
  itComBanco('sem conta: null', async (tx) => {
    assert.equal(await criarRepoPerfis(tx).exportar('00000000-0000-4000-8000-00000000dead'), null);
  });
});

describe('criarRepoPerfis/1 · excluir', () => {
  itComBanco('apaga a conta; de novo, já não existe', async (tx) => {
    const ana = await criarUsuario(tx);
    const repo = criarRepoPerfis(tx);
    assert.equal(await repo.excluir(ana.id), 'excluida');
    assert.equal(await repo.ler(ana.id), null);
    assert.equal(await repo.excluir(ana.id), 'inexistente');
  });
});
