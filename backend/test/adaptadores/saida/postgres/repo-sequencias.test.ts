import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoSequencias } from '../../../../src/adaptadores/saida/postgres/repo-sequencias.ts';
import { criarRepoPerfisPublicos } from '../../../../src/adaptadores/saida/postgres/repo-perfis-publicos.ts';
import { itComBanco } from '../../../support/banco.ts';
import { criarUsuario, dadosSequencia } from '../../../support/fabrica.ts';

describe('criarRepoSequencias/1', () => {
  itComBanco('cria e lista com os mesmos dados, na ordem das posturas', async (tx) => {
    const repo = criarRepoSequencias(tx);
    const ana = await criarUsuario(tx);
    const d = dadosSequencia();
    const criada = await repo.criar(ana.id, d);
    assert.match(criada!.atualizadaEm, /^\d{4}-\d\d-\d\dT/);
    assert.deepEqual(await repo.listar(ana.id), [{ ...d, atualizadaEm: criada!.atualizadaEm, link: null }]);
  });
  itComBanco('criar com id que já existe devolve null e não mexe na original', async (tx) => {
    const repo = criarRepoSequencias(tx);
    const [ana, bia] = [await criarUsuario(tx), await criarUsuario(tx)];
    const d = dadosSequencia();
    await repo.criar(ana.id, d);
    assert.equal(await repo.criar(bia.id, { ...d, nome: 'Outra' }), null);
    assert.equal((await repo.listar(ana.id))[0]?.nome, d.nome);
  });
  itComBanco('altera a própria; a de outra pessoa devolve null', async (tx) => {
    const repo = criarRepoSequencias(tx);
    const [ana, bia] = [await criarUsuario(tx), await criarUsuario(tx)];
    const d = dadosSequencia();
    await repo.criar(ana.id, d);
    const nova = { ...d, nome: 'Quadril', itens: [{ pose: 'arco', duracao: 45 }], descanso: null };
    assert.equal(await repo.alterar(bia.id, nova), null);
    const alterada = (await repo.alterar(ana.id, nova))!;
    assert.deepEqual(alterada, { ...nova, atualizadaEm: alterada.atualizadaEm, link: null });
  });
  itComBanco('quantas conta só as da pessoa', async (tx) => {
    const repo = criarRepoSequencias(tx);
    const [ana, bia] = [await criarUsuario(tx), await criarUsuario(tx)];
    await repo.criar(ana.id, dadosSequencia());
    assert.deepEqual([await repo.quantas(ana.id), await repo.quantas(bia.id)], [1, 0]);
  });
  itComBanco('exclui só a própria', async (tx) => {
    const repo = criarRepoSequencias(tx);
    const [ana, bia] = [await criarUsuario(tx), await criarUsuario(tx)];
    const d = dadosSequencia();
    await repo.criar(ana.id, d);
    await repo.excluir(bia.id, d.id);
    assert.equal(await repo.quantas(ana.id), 1);
    await repo.excluir(ana.id, d.id);
    assert.equal(await repo.quantas(ana.id), 0);
  });
  itComBanco('emFila entrega o repositório da mesma transação', async (tx) => {
    const ana = await criarUsuario(tx);
    const n = await criarRepoSequencias(tx).emFila(ana.id, async (repo) => {
      await repo.criar(ana.id, dadosSequencia());
      return repo.quantas(ana.id);
    });
    assert.equal(n, 1);
  });
});

describe('criarRepoSequencias/1 · link', () => {
  itComBanco('liga, repete o mesmo código, desliga, e o código antigo não volta', async (tx) => {
    const repo = criarRepoSequencias(tx);
    const [prof, bia] = [await criarUsuario(tx, { nome: 'Paula' }), await criarUsuario(tx)];
    await tx`update public.perfis set papel = 'professor' where id = ${prof.id}`;
    const d = dadosSequencia();
    assert.equal((await repo.criar(prof.id, d))?.link, null);
    assert.equal(await repo.ligarLink(bia.id, d.id), null);
    const codigo = (await repo.ligarLink(prof.id, d.id))!;
    assert.equal(await repo.ligarLink(prof.id, d.id), codigo);
    assert.equal((await repo.listar(prof.id))[0]?.link, codigo);
    assert.equal((await repo.alterar(prof.id, d))?.link, codigo);
    await repo.desligarLink(bia.id, d.id);
    const esperada = { nome: d.nome, itens: d.itens, descanso: d.descanso, autor: 'Paula', autorPerfil: null };
    assert.deepEqual(await repo.peloLink(codigo), esperada);
    await repo.desligarLink(prof.id, d.id);
    assert.equal(await repo.peloLink(codigo), null);
    assert.notEqual(await repo.ligarLink(prof.id, d.id), codigo);
  });
  itComBanco('leva ao perfil à vista, e para de valer se o autor deixa de ser professor', async (tx) => {
    const repo = criarRepoSequencias(tx);
    const prof = await criarUsuario(tx);
    await tx`update public.perfis set papel = 'professor' where id = ${prof.id}`;
    const d = dadosSequencia();
    await repo.criar(prof.id, d);
    const codigo = (await repo.ligarLink(prof.id, d.id))!;
    const perfil = await criarRepoPerfisPublicos(tx).salvar(prof.id, { nome: 'P', apresentacao: '', visivel: true });
    assert.equal((await repo.peloLink(codigo))?.autorPerfil, perfil.id);
    await criarRepoPerfisPublicos(tx).ocultar(perfil.id, true);
    assert.equal((await repo.peloLink(codigo))?.autorPerfil, null);
    await tx`update public.perfis set papel = 'aluno' where id = ${prof.id}`;
    assert.equal(await repo.peloLink(codigo), null);
  });
});
