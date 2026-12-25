import assert from 'node:assert/strict';
import { describe } from 'node:test';
import type postgres from 'postgres';
import { criarRepoSuporte } from '../../../../src/adaptadores/saida/postgres/repo-suporte.ts';
import type { Filtros, StatusChamado } from '../../../../src/dominio/suporte/regras.ts';
import { itComBanco } from '../../../support/banco.ts';
import { anexo, criarUsuario } from '../../../support/fabrica.ts';

type Tx = postgres.TransactionSql;
const novo = (usuarioId: string, a: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  usuarioId,
  categoria: 'erro' as const,
  assunto: 'O app travou',
  contexto: 'web',
  impressao: crypto.randomUUID(),
  sinais: [],
  suspeito: false,
  ...a,
});
const mensagem = (chamadoId: string, autorId: string, a: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  chamadoId,
  autorId,
  texto: 'oi',
  anexos: [] as string[],
  doAtendimento: false,
  interna: false,
  ...a,
});
const filtros = (a: Partial<Filtros> = {}): Filtros => ({
  status: [],
  categoria: [],
  prioridade: [],
  responsavel: 'todos',
  suspeitos: false,
  busca: '',
  ordem: 'recentes',
  ...a,
});
const preparar = async (tx: Tx) => ({
  repo: criarRepoSuporte(tx),
  ana: await criarUsuario(tx, { nome: 'Ana' }),
  adm: await criarUsuario(tx, { nome: 'Ada' }),
});

describe('criarRepoSuporte/1', () => {
  itComBanco('a pessoa lê a conversa sem as notas internas; o admin lê tudo', async (tx) => {
    const { repo, ana, adm } = await preparar(tx);
    const c = novo(ana.id);
    const a = anexo();
    await repo.criar(c);
    await repo.guardarAnexo(ana.id, a);
    assert.equal(await repo.acrescentar(mensagem(c.id, ana.id, { texto: 'travou', anexos: [a.id] })), true);
    await repo.acrescentar(mensagem(c.id, adm.id, { texto: 'nota', doAtendimento: true, interna: true }));
    await repo.acrescentar(mensagem(c.id, adm.id, { texto: 'vamos ver', doAtendimento: true }));
    const meu = (await repo.ler(ana.id, c.id))!;
    assert.deepEqual(
      meu.mensagens.map((m) => [m.texto, m.doAtendimento]),
      [
        ['travou', false],
        ['vamos ver', true],
      ],
    );
    assert.deepEqual(meu.mensagens[0]?.anexos, [a]);
    assert.ok(Number.isInteger(meu.numero));
    assert.equal(await repo.ler(adm.id, c.id), null);
    const admin = (await repo.lerComoAdmin(c.id))!;
    assert.deepEqual(
      admin.mensagens.map((m) => [m.texto, m.interna, m.autor]),
      [
        ['travou', false, 'Ana'],
        ['nota', true, 'Ada'],
        ['vamos ver', false, 'Ada'],
      ],
    );
    assert.deepEqual([admin.nome, admin.email, admin.pessoa.chamados, admin.pessoa.bloqueadaAte], ['Ana', ana.email, 1, null]);
    assert.equal(await repo.lerComoAdmin(crypto.randomUUID()), null);
    assert.deepEqual([await repo.donoDe(c.id), await repo.donoDe(crypto.randomUUID())], [ana.id, null]);
    assert.equal(await repo.mensagensNaHora(ana.id), 1);
  });
  itComBanco('mensagem com o mesmo id não entra duas vezes', async (tx) => {
    const { repo, ana } = await preparar(tx);
    const c = novo(ana.id);
    await repo.criar(c);
    const m = mensagem(c.id, ana.id);
    assert.deepEqual([await repo.acrescentar(m), await repo.acrescentar(m)], [true, false]);
  });
  itComBanco('alterar muda só o que veio; novidade e visto', async (tx) => {
    const { repo, ana, adm } = await preparar(tx);
    const c = novo(ana.id);
    await repo.criar(c);
    const antes = (await repo.listar(ana.id))[0]!;
    await repo.alterar(c.id, { prioridade: 'alta', responsavelId: adm.id });
    let lido = (await repo.lerComoAdmin(c.id))!;
    assert.deepEqual([lido.status, lido.prioridade, lido.responsavel, lido.atualizadoEm], ['aberto', 'alta', 'Ada', antes.atualizadoEm]);
    await repo.alterar(c.id, { status: 'aguardando', categoria: 'duvida', suspeito: false, novidade: true, mexeu: true });
    lido = (await repo.lerComoAdmin(c.id))!;
    assert.deepEqual([lido.status, lido.categoria, lido.responsavel], ['aguardando', 'duvida', 'Ada']);
    assert.ok(lido.atualizadoEm > antes.atualizadoEm);
    assert.equal((await repo.listar(ana.id))[0]?.novidade, true);
    await repo.marcarVisto(c.id);
    assert.equal((await repo.listar(ana.id))[0]?.novidade, false);
    await repo.alterar(c.id, { responsavelId: null });
    assert.equal((await repo.lerComoAdmin(c.id))?.responsavel, null);
  });
  itComBanco('situacao conta o que vale para os limites', async (tx) => {
    const { repo, ana, adm } = await preparar(tx);
    const c = novo(ana.id);
    await repo.criar(c);
    await repo.criar(novo(adm.id, { impressao: c.impressao }));
    const s = await repo.situacao(ana.id, c.impressao);
    assert.ok(s.horasDeConta >= 0 && s.horasDeConta < 1);
    assert.deepEqual(
      { ...s, horasDeConta: 0 },
      { bloqueado: false, emAndamento: 1, ultimas24h: 1, repetido: true, iguaisDeOutros: 1, spam: 0, horasDeConta: 0 },
    );
    await repo.alterar(c.id, { status: 'spam' });
    await repo.bloquear(ana.id, 30, null);
    const depois = await repo.situacao(ana.id, c.impressao);
    assert.deepEqual([depois.bloqueado, depois.emAndamento, depois.repetido, depois.spam], [true, 0, false, 1]);
    await repo.bloquear(ana.id, 30, adm.id);
    assert.ok((await repo.lerComoAdmin(c.id))?.pessoa.bloqueadaAte);
    await repo.bloquear(ana.id, 0, adm.id);
    assert.equal((await repo.situacao(ana.id, 'x')).bloqueado, false);
  });
  itComBanco('atendimento combina filtros, busca e ordem', async (tx) => {
    const { repo, ana, adm } = await preparar(tx);
    const marca = `m${crypto.randomUUID().slice(0, 8)}`;
    const a = novo(ana.id, { assunto: `Primeiro ${marca}` });
    const b = novo(ana.id, { assunto: `Segundo ${marca}`, categoria: 'duvida', suspeito: true, sinais: ['links'] });
    await repo.criar(a);
    await repo.criar(b);
    await repo.alterar(b.id, { prioridade: 'urgente', responsavelId: adm.id, mexeu: true });
    const achar = async (f: Partial<Filtros>) =>
      (await repo.atendimento(adm.id, filtros({ busca: marca, ...f }), 50, 0)).map((c) => (c.id === a.id ? 'a' : 'b')).join('');
    assert.equal(await achar({}), 'ba');
    assert.equal(await achar({ ordem: 'antigos' }), 'ab');
    assert.equal(await achar({ ordem: 'prioridade' }), 'ba');
    assert.equal(await achar({ status: ['aberto'], categoria: ['duvida', 'conta'], prioridade: ['urgente'] }), 'b');
    assert.equal(await achar({ responsavel: 'eu' }), 'b');
    assert.equal(await achar({ responsavel: 'ninguem' }), 'a');
    assert.equal(await achar({ suspeitos: true }), 'b');
    assert.equal(await achar({ status: ['spam'] }), '');
    const [porNumero] = await repo.atendimento(adm.id, filtros({ busca: `#${(await repo.lerComoAdmin(a.id))!.numero}` }), 50, 0);
    assert.deepEqual([porNumero?.id, porNumero?.email, porNumero?.papel, porNumero?.sinais], [a.id, ana.email, 'aluno', []]);
    assert.equal((await repo.atendimento(adm.id, filtros({ busca: marca }), 1, 1)).length, 1);
  });
  itComBanco('contagem e pendentes acompanham as mudanças', async (tx) => {
    const { repo, ana } = await preparar(tx);
    const [antes, p] = [await repo.contagem(), await repo.pendentes()];
    const c = novo(ana.id, { suspeito: true });
    await repo.criar(c);
    assert.deepEqual(await repo.pendentes(), { chamados: p.chamados + 1, suspeitos: p.suspeitos + 1 });
    await repo.alterar(c.id, { status: 'resolvido' });
    const depois = await repo.contagem();
    assert.deepEqual([depois.aberto, depois.resolvido], [antes.aberto, antes.resolvido + 1]);
    assert.deepEqual(Object.keys(depois) as StatusChamado[], ['aberto', 'em_atendimento', 'aguardando', 'resolvido', 'encerrado', 'spam']);
  });
  itComBanco('anexos: só os próprios e ainda livres; o apagado vai para a fila', async (tx) => {
    const { repo, ana, adm } = await preparar(tx);
    const [a, b] = [anexo({ nome: 'a.png' }), anexo({ nome: 'b.png' })];
    await repo.guardarAnexo(ana.id, a);
    await repo.guardarAnexo(ana.id, b);
    assert.equal(await repo.anexosNoDia(ana.id), 2);
    assert.deepEqual(await repo.anexosLivres(ana.id, [a.id, b.id]), [a, b]);
    assert.deepEqual(await repo.anexosLivres(adm.id, [a.id]), []);
    const c = novo(ana.id);
    await repo.criar(c);
    await repo.acrescentar(mensagem(c.id, ana.id, { anexos: [a.id] }));
    assert.deepEqual(await repo.anexosLivres(ana.id, [a.id, b.id]), [b]);
    await tx`delete from auth.users where id = ${ana.id}`;
    assert.ok((await repo.arquivosParaApagar(1000)).includes(a.caminho));
    const naFila = async () => (await repo.arquivosParaApagar(1000)).includes(a.caminho);
    await repo.arquivosApagados([a.caminho]);
    assert.equal(await naFila(), false);
    // O endereço de envio ainda valia: quando ele vence, o caminho é apagado de novo e sai da fila.
    await tx`update public.arquivos_a_apagar set criado_em = now() - interval '4 hours' where caminho = ${a.caminho}`;
    assert.equal(await naFila(), true);
    await repo.arquivosApagados([a.caminho]);
    assert.equal((await tx`select 1 from public.arquivos_a_apagar where caminho = ${a.caminho}`).length, 0);
  });
  itComBanco('filtros são de cada admin', async (tx) => {
    const { repo, ana, adm } = await preparar(tx);
    const f = { id: crypto.randomUUID(), nome: 'Meus', filtros: filtros({ responsavel: 'eu' }) };
    assert.equal(await repo.salvarFiltro(adm.id, f), true);
    assert.equal(await repo.salvarFiltro(adm.id, { ...f, nome: 'Só meus' }), true);
    assert.equal(await repo.salvarFiltro(ana.id, f), false);
    await repo.excluirFiltro(ana.id, f.id);
    assert.deepEqual(await repo.filtros(adm.id), [{ ...f, nome: 'Só meus' }]);
    await repo.excluirFiltro(adm.id, f.id);
    assert.deepEqual(await repo.filtros(adm.id), []);
  });
  itComBanco('emFila desfaz tudo se algo falha no meio', async (tx) => {
    const { repo, ana } = await preparar(tx);
    const c = novo(ana.id);
    await assert.rejects(
      repo.emFila(ana.id, async (r) => {
        await r.criar(c);
        throw new Error('no meio');
      }),
      /no meio/,
    );
    assert.equal(await repo.donoDe(c.id), null);
    assert.equal(await repo.emFila(ana.id, (r) => r.anexosNoDia(ana.id)), 0);
  });
});

describe('criarRepoSuporte/1 · assumir', () => {
  itComBanco('o primeiro a responder fica responsável; o segundo não toma o lugar', async (tx) => {
    const { repo, ana, adm } = await preparar(tx);
    const outro = await criarUsuario(tx);
    const c = novo(ana.id);
    await repo.criar(c);
    await repo.alterar(c.id, { assumeId: adm.id });
    await repo.alterar(c.id, { assumeId: outro.id });
    const [l] = await tx`select responsavel_id from public.chamados where id = ${c.id}`;
    assert.equal(l!.responsavel_id, adm.id);
  });
});
