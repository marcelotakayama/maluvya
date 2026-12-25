import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoPublicacoes } from '../../../../src/adaptadores/saida/postgres/repo-publicacoes.ts';
import { criarRepoPerfisPublicos } from '../../../../src/adaptadores/saida/postgres/repo-perfis-publicos.ts';
import { itComBanco } from '../../../support/banco.ts';
import { criarUsuario, dadosPublicacao } from '../../../support/fabrica.ts';

describe('criarRepoPublicacoes/1', () => {
  itComBanco('do envio à aprovação: só aparece para todos depois de aprovada', async (tx) => {
    const repo = criarRepoPublicacoes(tx);
    const [prof, adm] = [await criarUsuario(tx, { nome: 'Paula' }), await criarUsuario(tx)];
    const d = dadosPublicacao();
    const antes = await repo.emAnalise();
    const enviada = (await repo.enviar(d, { autorId: prof.id, autorNome: 'Paula', porId: prof.id, noAr: false }))!;
    const { versao } = enviada;
    assert.deepEqual(enviada, {
      ...d,
      autor: 'Paula',
      status: 'em_analise',
      versao,
      mensagem: null,
      noAr: false,
      enviadaEm: enviada.enviadaEm,
    });
    assert.equal(await repo.emAnalise(), antes + 1);
    const noAr = async () => (await repo.prontas()).find((p) => p.id === d.id);
    assert.equal(await noAr(), undefined);
    assert.equal(await repo.decidir({ id: d.id, versao: versao + 1, aprovar: true, mensagem: null, porId: adm.id }), null);
    const ok = await repo.decidir({ id: d.id, versao, aprovar: true, mensagem: null, porId: adm.id });
    assert.deepEqual([ok?.status, ok?.noAr], ['publicada', true]);
    const pronta = (await noAr())!;
    assert.deepEqual(pronta, { ...d, autor: 'Paula', autorPerfil: null, publicadaEm: pronta.publicadaEm });
    assert.equal(await repo.decidir({ id: d.id, versao, aprovar: false, mensagem: 'x', porId: adm.id }), null);
  });
  itComBanco('versão nova rejeitada não tira do ar a que já valia', async (tx) => {
    const repo = criarRepoPublicacoes(tx);
    const prof = await criarUsuario(tx);
    const d = dadosPublicacao({ nome: 'Boa' });
    const quem = { autorId: prof.id, autorNome: 'Ana Teste', porId: prof.id, noAr: false };
    const primeira = (await repo.enviar(d, quem))!;
    await repo.decidir({ id: d.id, versao: primeira.versao, aprovar: true, mensagem: null, porId: prof.id });
    const segunda = (await repo.enviar({ ...d, nome: 'Ruim' }, quem))!;
    assert.ok(segunda.versao > primeira.versao);
    const r = await repo.decidir({ id: d.id, versao: segunda.versao, aprovar: false, mensagem: 'Pior que antes', porId: prof.id });
    assert.deepEqual([r?.nome, r?.status, r?.mensagem, r?.noAr], ['Ruim', 'rejeitada', 'Pior que antes', true]);
    assert.equal((await repo.prontas()).find((p) => p.id === d.id)?.nome, 'Boa');
    const reenviada = (await repo.enviar(d, quem))!;
    assert.deepEqual([reenviada.status, reenviada.mensagem, reenviada.versao > segunda.versao], ['em_analise', null, true]);
  });
  itComBanco('oficial entra no ar na hora; retirar e excluir', async (tx) => {
    const repo = criarRepoPublicacoes(tx);
    const adm = await criarUsuario(tx);
    const d = dadosPublicacao({ descanso: null });
    const p = (await repo.enviar(d, { autorId: null, autorNome: null, porId: adm.id, noAr: true }))!;
    assert.deepEqual([p.status, p.autor, p.noAr], ['publicada', null, true]);
    assert.equal(await repo.donoDe(d.id), null);
    const r = await repo.retirar(d.id, 'Postura errada', adm.id);
    assert.deepEqual([r?.status, r?.noAr, r?.mensagem], ['retirada', false, 'Postura errada']);
    assert.equal(await repo.retirar(d.id, 'De novo', adm.id), null);
    await repo.excluir(d.id);
    assert.equal(await repo.donoDe(d.id), undefined);
  });
  itComBanco('minhas, quantas e a fila de revisão', async (tx) => {
    const repo = criarRepoPublicacoes(tx);
    const [ana, bia] = [await criarUsuario(tx), await criarUsuario(tx)];
    const [a, b, o] = [dadosPublicacao(), dadosPublicacao(), dadosPublicacao()];
    await repo.enviar(a, { autorId: ana.id, autorNome: 'Ana', porId: ana.id, noAr: false });
    await repo.enviar(b, { autorId: bia.id, autorNome: 'Bia', porId: bia.id, noAr: false });
    await repo.enviar(o, { autorId: null, autorNome: null, porId: bia.id, noAr: true });
    assert.deepEqual(
      (await repo.minhas(ana.id, false)).map((p) => p.id),
      [a.id],
    );
    assert.ok((await repo.minhas(ana.id, true)).some((p) => p.id === o.id));
    assert.equal(await repo.quantas(ana.id), 1);
    assert.ok((await repo.paraRevisao('em_analise')).every((p) => p.status === 'em_analise'));
    const todas = (await repo.paraRevisao(undefined)).map((p) => p.id);
    assert.ok(todas.indexOf(a.id) >= 0 && todas.indexOf(a.id) < todas.indexOf(o.id), 'em análise vem antes');
  });
  itComBanco('apagar e recriar com o mesmo id não reaproveita a versão que o admin leu', async (tx) => {
    const repo = criarRepoPublicacoes(tx);
    const prof = await criarUsuario(tx);
    const quem = { autorId: prof.id, autorNome: 'Ana', porId: prof.id, noAr: false };
    const d = dadosPublicacao();
    const lida = (await repo.enviar(d, quem))!;
    await repo.excluir(d.id);
    await repo.enviar({ ...d, nome: 'Trocada' }, quem);
    assert.equal(await repo.decidir({ id: d.id, versao: lida.versao, aprovar: true, mensagem: null, porId: prof.id }), null);
  });
  itComBanco('enviar com o id de outro autor não muda nada', async (tx) => {
    const repo = criarRepoPublicacoes(tx);
    const [ana, bia] = [await criarUsuario(tx), await criarUsuario(tx)];
    const d = dadosPublicacao({ nome: 'Da Ana' });
    await repo.enviar(d, { autorId: ana.id, autorNome: 'Ana', porId: ana.id, noAr: false });
    for (const autorId of [bia.id, null]) {
      assert.equal(await repo.enviar({ ...d, nome: 'X' }, { autorId, autorNome: null, porId: bia.id, noAr: true }), null);
    }
    assert.deepEqual([(await repo.minhas(ana.id, false))[0]?.nome, await repo.donoDe(d.id)], ['Da Ana', ana.id]);
  });
  itComBanco('a pronta leva ao perfil público do professor, se ele está à vista', async (tx) => {
    const repo = criarRepoPublicacoes(tx);
    const prof = await criarUsuario(tx);
    const d = dadosPublicacao();
    await repo.enviar(d, { autorId: prof.id, autorNome: 'Ana', porId: prof.id, noAr: true });
    const perfil = async () => (await repo.prontas()).find((p) => p.id === d.id)?.autorPerfil;
    assert.equal(await perfil(), null);
    const perfis = criarRepoPerfisPublicos(tx);
    const { id } = await perfis.salvar(prof.id, { nome: 'Ana', apresentacao: '', visivel: true });
    assert.equal(await perfil(), id);
    await perfis.ocultar(id, true);
    assert.equal(await perfil(), null);
  });
  itComBanco('trocar o nome do perfil não muda a assinatura do que foi aprovado', async (tx) => {
    const repo = criarRepoPublicacoes(tx);
    const prof = await criarUsuario(tx, { nome: 'Paula' });
    assert.equal(await repo.nomeDe(prof.id), 'Paula');
    const d = dadosPublicacao();
    const { versao } = (await repo.enviar(d, { autorId: prof.id, autorNome: 'Paula', porId: prof.id, noAr: false }))!;
    await tx`update public.perfis set nome = 'Maluvya' where id = ${prof.id}`;
    const aprovada = await repo.decidir({ id: d.id, versao, aprovar: true, mensagem: null, porId: prof.id });
    assert.deepEqual([aprovada?.autor, (await repo.prontas()).find((p) => p.id === d.id)?.autor], ['Paula', 'Paula']);
  });
  itComBanco('emFila entrega o repositório da mesma transação', async (tx) => {
    const ana = await criarUsuario(tx);
    assert.equal(await criarRepoPublicacoes(tx).emFila(ana.id, (repo) => repo.quantas(ana.id)), 0);
  });
});
