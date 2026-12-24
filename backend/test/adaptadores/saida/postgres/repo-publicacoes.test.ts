import assert from 'node:assert/strict';
import { describe } from 'node:test';
import { criarRepoPublicacoes } from '../../../../src/adaptadores/saida/postgres/repo-publicacoes.ts';
import { itComBanco } from '../../../support/banco.ts';
import { criarUsuario, dadosPublicacao } from '../../../support/fabrica.ts';

describe('criarRepoPublicacoes/1', () => {
  itComBanco('do envio à aprovação: só aparece para todos depois de aprovada', async (tx) => {
    const repo = criarRepoPublicacoes(tx);
    const [prof, adm] = [await criarUsuario(tx, { nome: 'Paula' }), await criarUsuario(tx)];
    const d = dadosPublicacao();
    const antes = await repo.emAnalise();
    const enviada = await repo.enviar(d, { autorId: prof.id, porId: prof.id, noAr: false });
    assert.deepEqual(enviada, {
      ...d,
      autor: 'Paula',
      status: 'em_analise',
      versao: 1,
      mensagem: null,
      noAr: false,
      enviadaEm: enviada.enviadaEm,
    });
    assert.equal(await repo.emAnalise(), antes + 1);
    const noAr = async () => (await repo.prontas()).find((p) => p.id === d.id);
    assert.equal(await noAr(), undefined);
    assert.equal(await repo.decidir({ id: d.id, versao: 2, aprovar: true, mensagem: null, porId: adm.id }), null);
    const ok = await repo.decidir({ id: d.id, versao: 1, aprovar: true, mensagem: null, porId: adm.id });
    assert.deepEqual([ok?.status, ok?.noAr], ['publicada', true]);
    const pronta = (await noAr())!;
    assert.deepEqual(pronta, { ...d, autor: 'Paula', publicadaEm: pronta.publicadaEm });
    assert.equal(await repo.decidir({ id: d.id, versao: 1, aprovar: false, mensagem: 'x', porId: adm.id }), null);
  });
  itComBanco('versão nova rejeitada não tira do ar a que já valia', async (tx) => {
    const repo = criarRepoPublicacoes(tx);
    const prof = await criarUsuario(tx);
    const d = dadosPublicacao({ nome: 'Boa' });
    const quem = { autorId: prof.id, porId: prof.id, noAr: false };
    await repo.enviar(d, quem);
    await repo.decidir({ id: d.id, versao: 1, aprovar: true, mensagem: null, porId: prof.id });
    assert.equal((await repo.enviar({ ...d, nome: 'Ruim' }, quem)).versao, 2);
    const r = await repo.decidir({ id: d.id, versao: 2, aprovar: false, mensagem: 'Pior que antes', porId: prof.id });
    assert.deepEqual([r?.nome, r?.status, r?.mensagem, r?.noAr], ['Ruim', 'rejeitada', 'Pior que antes', true]);
    assert.equal((await repo.prontas()).find((p) => p.id === d.id)?.nome, 'Boa');
    const reenviada = await repo.enviar(d, quem);
    assert.deepEqual([reenviada.status, reenviada.mensagem, reenviada.versao], ['em_analise', null, 3]);
  });
  itComBanco('oficial entra no ar na hora; retirar e excluir', async (tx) => {
    const repo = criarRepoPublicacoes(tx);
    const adm = await criarUsuario(tx);
    const d = dadosPublicacao({ descanso: null });
    const p = await repo.enviar(d, { autorId: null, porId: adm.id, noAr: true });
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
    await repo.enviar(a, { autorId: ana.id, porId: ana.id, noAr: false });
    await repo.enviar(b, { autorId: bia.id, porId: bia.id, noAr: false });
    await repo.enviar(o, { autorId: null, porId: bia.id, noAr: true });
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
});
