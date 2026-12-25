import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as s from '../../../src/aplicacao/suporte/index.ts';
import type { ChamadoAberto } from '../../../src/aplicacao/suporte/index.ts';
import { anexo, chamado, chamadoAdmin, pedidoChamado, situacao } from '../../support/fabrica.ts';
import { armazemFalso, auditoriaFalsa, capturarLog, papeisFalsos, suporteFalso } from '../../support/fakes.ts';

const EU = 'eu';
const deps = (repo: Parameters<typeof suporteFalso>[0] = {}, arq: Parameters<typeof armazemFalso>[0] = {}) => ({
  suporte: suporteFalso(repo),
  armazem: armazemFalso(arq),
  papeis: papeisFalsos({ adm: 'admin' }),
  segundoFator: true,
  auditoria: auditoriaFalsa(),
});
type Deps = ReturnType<typeof deps>;
const codigo = (r: { ok: boolean; erro?: { codigo: string } }) => (r.ok ? 'ok' : r.erro?.codigo);
const chamou = (d: Deps, metodo: string) => d.suporte.chamadas.filter(([m]) => m === metodo);
const id = crypto.randomUUID();
const resposta = (a: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  chamadoId: id,
  texto: 'Segue o detalhe',
  anexos: [],
  ...a,
});
const msg = (a: Partial<ChamadoAberto['mensagens'][number]> = {}) => ({
  id: crypto.randomUUID(),
  doAtendimento: false,
  texto: 'oi',
  anexos: [],
  em: '2026-12-25T00:00:00.000Z',
  ...a,
});

describe('listarChamados/2', () => {
  it('mostra spam como encerrado', async () => {
    const r = await s.listarChamados(deps({ listar: async () => [chamado({ status: 'spam' }), chamado()] }), EU);
    assert.deepEqual(r.ok && r.valor.map((c) => c.status), ['encerrado', 'aberto']);
  });
});

describe('lerChamado/3', () => {
  it('traz os anexos com link, sem o caminho, e marca como visto', async () => {
    const a = anexo();
    const d = deps({ ler: async () => chamado({ id, novidade: true, mensagens: [msg({ anexos: [a] })] }) });
    const r = await s.lerChamado(d, EU, { id });
    assert.deepEqual(r.ok && r.valor.mensagens[0]?.anexos, [
      { id: a.id, nome: a.nome, tipo: a.tipo, tamanho: a.tamanho, url: `http://arquivos.teste/${a.caminho}` },
    ]);
    assert.deepEqual(chamou(d, 'marcarVisto'), [['marcarVisto', id]]);
  });
  it('sem novidade não grava nada; anexos desligados: link null', async () => {
    const d = { ...deps({ ler: async () => chamado({ mensagens: [msg({ anexos: [anexo()] })] }) }), armazem: null };
    const r = await s.lerChamado(d, EU, { id });
    assert.equal(r.ok && r.valor.mensagens[0]?.anexos[0]?.url, null);
    assert.equal(
      d.suporte.chamadas.some(([m]) => m === 'marcarVisto'),
      false,
    );
  });
  it('de outra pessoa: inexistente; id inválido: recusa', async () => {
    assert.equal(codigo(await s.lerChamado(deps({ ler: async () => null }), EU, { id })), 'inexistente');
    assert.equal(codigo(await s.lerChamado(deps(), EU, { id: 'x' })), 'dados_invalidos');
  });
});

describe('prepararAnexo/3', () => {
  const arquivo = { nome: 'tela.png', tipo: 'image/png', tamanho: 20 };
  it('reserva e devolve o endereço, com um caminho que não é o id', async () => {
    const d = deps();
    const r = await s.prepararAnexo(d, EU, arquivo);
    const guardado = chamou(d, 'guardarAnexo')[0]?.[2] as { id: string; caminho: string };
    assert.ok(r.ok && r.valor.id === guardado.id && r.valor.url.endsWith(guardado.caminho) && guardado.caminho !== guardado.id);
  });
  it('com o atendimento suspenso, não reserva nada', async () => {
    const d = deps({ situacao: async () => situacao({ bloqueado: true }) });
    assert.equal(codigo(await s.prepararAnexo(d, EU, arquivo)), 'suporte_bloqueado');
    assert.deepEqual([chamou(d, 'guardarAnexo'), d.armazem.chamadas], [[], []]);
  });
  it('tipo proibido, limite do dia e serviço fora', async () => {
    assert.equal(codigo(await s.prepararAnexo(deps(), EU, { ...arquivo, tipo: 'text/html' })), 'dados_invalidos');
    const cheio = deps({ anexosNoDia: async () => 20 });
    assert.equal(codigo(await s.prepararAnexo(cheio, EU, arquivo)), 'limite_anexos');
    assert.deepEqual(cheio.armazem.chamadas, []);
    assert.equal(codigo(await s.prepararAnexo(deps({}, { linkDeEnvio: async () => null }), EU, arquivo)), 'anexos_indisponiveis');
    assert.equal(codigo(await s.prepararAnexo({ ...deps(), armazem: null }, EU, arquivo)), 'anexos_indisponiveis');
  });
});

describe('abrirChamado/3', () => {
  it('abre com a descrição como primeira mensagem', async () => {
    const d = deps();
    const p = pedidoChamado();
    assert.equal(codigo(await s.abrirChamado(d, EU, p)), 'ok');
    const criado = chamou(d, 'criar')[0]?.[1] as { suspeito: boolean; sinais: string[]; impressao: string };
    assert.deepEqual([criado.suspeito, criado.sinais, criado.impressao.length], [false, [], 64]);
    assert.deepEqual(chamou(d, 'acrescentar')[0]?.[1], {
      id: p.id,
      chamadoId: p.id,
      autorId: EU,
      texto: p.descricao,
      anexos: [],
      doAtendimento: false,
      interna: false,
    });
  });
  it('repetir o pedido devolve o mesmo chamado, sem abrir outro', async () => {
    const d = deps({ donoDe: async () => EU });
    assert.equal(codigo(await s.abrirChamado(d, EU, pedidoChamado())), 'ok');
    assert.deepEqual(chamou(d, 'criar'), []);
  });
  it('repetido em paralelo: o segundo encontra o primeiro na fila', async () => {
    let n = 0;
    const d = deps({ donoDe: async () => (n++ === 0 ? null : EU) });
    assert.equal(codigo(await s.abrirChamado(d, EU, pedidoChamado())), 'ok');
    assert.deepEqual(chamou(d, 'criar'), []);
  });
  it('acima dos limites, recusa', async () => {
    const d = deps({ situacao: async () => situacao({ emAndamento: 5 }) });
    assert.equal(codigo(await s.abrirChamado(d, EU, pedidoChamado())), 'limite_chamados');
    assert.deepEqual(chamou(d, 'criar'), []);
  });
  it('o limite de professor e admin é maior; conta sem papel vale como aluno', async () => {
    const cheio = { situacao: async () => situacao({ emAndamento: 5 }) };
    assert.equal(codigo(await s.abrirChamado(deps(cheio), 'adm', pedidoChamado())), 'ok');
    const semPapel = { ...deps(cheio), papeis: papeisFalsos({}, { papelDe: async () => null }) };
    assert.equal(codigo(await s.abrirChamado(semPapel, EU, pedidoChamado())), 'limite_chamados');
  });
  it('com cara de abuso, entra marcado', async () => {
    const d = deps({ situacao: async () => situacao({ iguaisDeOutros: 3 }) });
    assert.equal(codigo(await s.abrirChamado(d, EU, pedidoChamado())), 'ok');
    assert.equal((chamou(d, 'criar')[0]?.[1] as { suspeito: boolean }).suspeito, true);
  });
  it('dados inválidos: recusa', async () => assert.equal(codigo(await s.abrirChamado(deps(), EU, {})), 'dados_invalidos'));

  describe('anexos', () => {
    const a = anexo();
    const abrir = (d: Omit<Deps, 'armazem'> & { armazem: Deps['armazem'] | null }) =>
      s.abrirChamado(d, EU, pedidoChamado({ anexos: [a.id] }));
    const campo = async (d: Deps) => {
      const r = await abrir(d);
      return r.ok ? null : r.erro.campos?.anexos;
    };
    const livre = { anexosLivres: async () => [a] };
    it('conferido, entra na mensagem', async () => assert.equal(codigo(await abrir(deps(livre))), 'ok'));
    it('de outra pessoa ou já usado: recusa', async () => assert.match((await campo(deps()))!, /não está mais disponível/));
    it('que não chegou: pede de novo', async () =>
      assert.match((await campo(deps(livre, { conferir: async () => null })))!, /não terminou/));
    it('que não é o que diz, ou maior que o permitido: recusa', async () => {
      assert.match(
        (await campo(deps(livre, { conferir: async () => ({ tamanho: 9, comeco: new TextEncoder().encode('<html>') }) })))!,
        /não é um arquivo válido/,
      );
      assert.match(
        (await campo(deps({ anexosLivres: async () => [a] }, { conferir: async () => ({ tamanho: 2e7, comeco: new Uint8Array(16) }) })))!,
        /não é um arquivo válido/,
      );
    });
    it('desligados: recusa', async () => assert.equal(codigo(await abrir({ ...deps(livre), armazem: null })), 'anexos_indisponiveis'));
  });
});

describe('responderChamado/3', () => {
  it('tira o chamado da espera', async () => {
    const d = deps({ ler: async () => chamado({ id, status: 'aguardando' }) });
    assert.equal(codigo(await s.responderChamado(d, EU, resposta())), 'ok');
    assert.deepEqual(chamou(d, 'alterar'), [['alterar', id, { status: 'em_atendimento', mexeu: true }]]);
  });
  it('mensagem repetida não entra de novo', async () => {
    const m = msg();
    const d = deps({ ler: async () => chamado({ id, mensagens: [m] }) });
    assert.equal(codigo(await s.responderChamado(d, EU, resposta({ id: m.id }))), 'ok');
    assert.deepEqual(chamou(d, 'acrescentar'), []);
    const emParalelo = deps({ acrescentar: async () => false });
    assert.equal(codigo(await s.responderChamado(emParalelo, EU, resposta())), 'ok');
    assert.deepEqual(chamou(emParalelo, 'alterar'), []);
  });
  it('recusas: encerrado, bloqueado, mensagens demais, anexo ruim, de outra pessoa, inválido', async () => {
    const com = async (repo: Parameters<typeof suporteFalso>[0], r = resposta()) => codigo(await s.responderChamado(deps(repo), EU, r));
    assert.equal(await com({ ler: async () => chamado({ status: 'spam' }) }), 'chamado_encerrado');
    assert.equal(await com({ situacao: async () => situacao({ bloqueado: true }) }), 'suporte_bloqueado');
    assert.equal(await com({ mensagensNaHora: async () => 20 }), 'muitas_tentativas');
    assert.equal(await com({}, resposta({ anexos: [crypto.randomUUID()] })), 'dados_invalidos');
    assert.equal(await com({ ler: async () => null }), 'inexistente');
    assert.equal(await com({}, resposta({ texto: '' })), 'dados_invalidos');
  });
  it('reabrir um resolvido respeita o limite de chamados em andamento; responder um em andamento, não', async () => {
    const com = (status: 'resolvido' | 'aberto') =>
      deps({ ler: async () => chamado({ id, status }), situacao: async () => situacao({ emAndamento: 5 }) });
    const d = com('resolvido');
    assert.equal(codigo(await s.responderChamado(d, EU, resposta())), 'limite_chamados');
    assert.deepEqual(chamou(d, 'acrescentar'), []);
    assert.equal(codigo(await s.responderChamado(com('aberto'), EU, resposta())), 'ok');
  });
  it('chamado que some enquanto a pessoa escreve: encerrado', async () => {
    let n = 0;
    assert.equal(
      codigo(await s.responderChamado(deps({ ler: async () => (n++ === 0 ? chamado() : null) }), EU, resposta())),
      'chamado_encerrado',
    );
  });
});

describe('resolverChamado/3', () => {
  it('a própria pessoa resolve o que está em andamento', async () => {
    const d = deps();
    assert.equal(codigo(await s.resolverChamado(d, EU, { id })), 'ok');
    assert.deepEqual(chamou(d, 'alterar'), [['alterar', id, { status: 'resolvido', mexeu: true }]]);
  });
  it('lê e grava dentro da fila: um spam marcado antes não vira resolvido', async () => {
    let naFila = false;
    const d = deps({
      emFila: (_u, fn) => ((naFila = true), fn(d.suporte)),
      ler: async () => chamado({ id, status: naFila ? 'spam' : 'aberto' }),
    });
    assert.equal(codigo(await s.resolverChamado(d, EU, { id })), 'chamado_encerrado');
    assert.deepEqual(chamou(d, 'alterar'), []);
  });
  it('encerrado, de outra pessoa ou inválido: recusa', async () => {
    assert.equal(
      codigo(await s.resolverChamado(deps({ ler: async () => chamado({ status: 'encerrado' }) }), EU, { id })),
      'chamado_encerrado',
    );
    assert.equal(codigo(await s.resolverChamado(deps({ ler: async () => null }), EU, { id })), 'inexistente');
    assert.equal(codigo(await s.resolverChamado(deps(), EU, {})), 'dados_invalidos');
  });
});

describe('atendimento: só admin', () => {
  it('quem não é admin não faz nada', async () => {
    const d = deps();
    for (const f of [
      s.listarAtendimento,
      s.lerNoAtendimento,
      s.atenderChamado,
      s.alterarChamado,
      s.bloquearPessoa,
      s.salvarFiltro,
      s.excluirFiltro,
    ]) {
      assert.equal(codigo(await f(d, EU, { id })), 'sem_permissao');
    }
    assert.equal(codigo(await s.listarFiltros(d, EU)), 'sem_permissao');
    assert.deepEqual(d.suporte.chamadas, []);
  });
  it('entrada inválida é recusada em todas', async () => {
    const d = deps();
    for (const f of [s.lerNoAtendimento, s.atenderChamado, s.alterarChamado, s.bloquearPessoa, s.salvarFiltro, s.excluirFiltro])
      assert.equal(codigo(await f(d, 'adm', {})), 'dados_invalidos');
    assert.equal(codigo(await s.listarAtendimento(d, 'adm', { pagina: '0' })), 'dados_invalidos');
  });
  it('chamado que não existe', async () => {
    const d = deps({ lerComoAdmin: async () => null });
    assert.equal(codigo(await s.lerNoAtendimento(d, 'adm', { id })), 'inexistente');
    assert.equal(codigo(await s.atenderChamado(d, 'adm', resposta({ interna: false }))), 'inexistente');
    assert.equal(codigo(await s.alterarChamado(d, 'adm', { id })), 'inexistente');
  });
});

describe('pendentes/1', () => {
  it('conta o que espera um admin', async () => assert.deepEqual(await s.pendentes(deps()), { chamados: 3, suspeitos: 1 }));
});

describe('listarAtendimento/3', () => {
  it('pagina de 20 em 20 e diz se há mais', async () => {
    const d = deps({ atendimento: async () => Array.from({ length: 21 }, () => chamadoAdmin()) });
    const r = await s.listarAtendimento(d, 'adm', { pagina: '2', status: 'aberto' });
    assert.deepEqual(r.ok && [r.valor.chamados.length, r.valor.temMais, r.valor.pagina, r.valor.contagem.aberto], [20, true, 2, 1]);
    assert.deepEqual(chamou(d, 'atendimento')[0]?.slice(3), [21, 20]);
  });
});

describe('atenderChamado/3', () => {
  it('nota interna não muda o chamado nem avisa a pessoa', async () => {
    const d = deps();
    assert.equal(codigo(await s.atenderChamado(d, 'adm', resposta({ interna: true }))), 'ok');
    assert.equal((chamou(d, 'acrescentar')[0]?.[1] as { interna: boolean }).interna, true);
    assert.deepEqual(chamou(d, 'alterar'), []);
  });
  it('resposta avisa, espera a pessoa e assume o chamado sem dono', async () => {
    const d = deps();
    await s.atenderChamado(d, 'adm', resposta({ interna: false }));
    assert.deepEqual(chamou(d, 'alterar')[0]?.[2], { status: 'aguardando', suspeito: false, novidade: true, mexeu: true, assumeId: 'adm' });
  });
  it('respeita a situação escolhida; quem já é responsável, só o banco sabe na hora', async () => {
    const d = deps({ lerComoAdmin: async () => chamadoAdmin({ responsavel: 'Outra' }) });
    await s.atenderChamado(d, 'adm', resposta({ interna: false, status: 'resolvido' }));
    assert.deepEqual(chamou(d, 'alterar')[0]?.[2], { status: 'resolvido', suspeito: false, novidade: true, mexeu: true, assumeId: 'adm' });
  });
  it('repetida ou com anexo ruim não entra', async () => {
    const m = { ...msg(), interna: false, autor: null };
    const d = deps({ lerComoAdmin: async () => chamadoAdmin({ mensagens: [m] }) });
    assert.equal(codigo(await s.atenderChamado(d, 'adm', resposta({ id: m.id, interna: false }))), 'ok');
    assert.equal(codigo(await s.atenderChamado(d, 'adm', resposta({ interna: false, anexos: [crypto.randomUUID()] }))), 'dados_invalidos');
    assert.deepEqual(chamou(d, 'acrescentar'), []);
  });
});

describe('alterarChamado/3', () => {
  const mudar = async (entrada: Record<string, unknown>, c = chamadoAdmin({ id })) => {
    const d = deps({ lerComoAdmin: async () => c });
    assert.equal(codigo(await s.alterarChamado(d, 'adm', { id, ...entrada })), 'ok');
    return { d, m: chamou(d, 'alterar')[0]?.[2] };
  };
  it('assume, solta e muda a prioridade sem avisar a pessoa', async () => {
    assert.deepEqual((await mudar({ responsavel: 'eu' })).m, { responsavelId: 'adm' });
    assert.deepEqual((await mudar({ responsavel: 'ninguem', prioridade: 'alta' })).m, { responsavelId: null, prioridade: 'alta' });
  });
  it('mudar a situação avisa; repetir a mesma, não', async () => {
    assert.deepEqual((await mudar({ status: 'resolvido' })).m, { status: 'resolvido', mexeu: true, novidade: true });
    assert.deepEqual((await mudar({ status: 'aberto' })).m, { status: 'aberto' });
  });
  it('spam não avisa; o terceiro suspende o atendimento', async () => {
    const um = await mudar({ status: 'spam' });
    assert.deepEqual([um.m, chamou(um.d, 'bloquear')], [{ status: 'spam', mexeu: true, novidade: false }, []]);
    const pessoa = { ...chamadoAdmin().pessoa, spam: 2 };
    assert.deepEqual(chamou((await mudar({ status: 'spam' }, chamadoAdmin({ pessoa }))).d, 'bloquear'), [
      ['bloquear', pessoa.id, 30, null],
    ]);
  });
});

describe('bloquearPessoa/3', () => {
  const usuarioId = crypto.randomUUID();
  it('suspende por 30 dias e libera', async () => {
    const d = deps();
    assert.equal(codigo(await s.bloquearPessoa(d, 'adm', { usuarioId, bloquear: true })), 'ok');
    assert.equal(codigo(await s.bloquearPessoa(d, 'adm', { usuarioId, bloquear: false })), 'ok');
    assert.deepEqual(chamou(d, 'bloquear'), [
      ['bloquear', usuarioId, 30, 'adm'],
      ['bloquear', usuarioId, 0, 'adm'],
    ]);
  });
  it('conta que não existe', async () => {
    const d = { ...deps(), papeis: papeisFalsos({}, { papelDe: async (u) => (u === 'adm' ? 'admin' : null) }) };
    assert.equal(codigo(await s.bloquearPessoa(d, 'adm', { usuarioId, bloquear: true })), 'usuario_inexistente');
  });
});

describe('filtros salvos', () => {
  const f = { id, nome: 'Urgentes', filtros: { prioridade: ['urgente'] } };
  it('lista, salva com os padrões e exclui', async () => {
    const d = deps();
    assert.deepEqual(await s.listarFiltros(d, 'adm'), { ok: true, valor: [] });
    assert.equal(codigo(await s.salvarFiltro(d, 'adm', f)), 'ok');
    assert.equal((chamou(d, 'salvarFiltro')[0]?.[2] as { filtros: { ordem: string } }).filtros.ordem, 'recentes');
    assert.equal(codigo(await s.excluirFiltro(d, 'adm', { id })), 'ok');
  });
  it('no limite ou de outro admin: recusa', async () => {
    const cheio = deps({ filtros: async () => Array.from({ length: 20 }, () => ({}) as never) });
    assert.equal(codigo(await s.salvarFiltro(cheio, 'adm', f)), 'dados_invalidos');
    assert.equal(codigo(await s.salvarFiltro(deps({ salvarFiltro: async () => false }), 'adm', f)), 'inexistente');
  });
});

describe('limparArquivos/1', () => {
  it('apaga do Storage e só depois tira da fila', async () => {
    const d = deps({ arquivosParaApagar: async () => ['a', 'b'] });
    await s.limparArquivos(d);
    assert.deepEqual([d.armazem.chamadas, chamou(d, 'arquivosApagados')], [[['apagar', ['a', 'b']]], [['arquivosApagados', ['a', 'b']]]]);
  });
  it('o que falhar fica na fila; erro inesperado só vai para o log', async () => {
    const d = deps({ arquivosParaApagar: async () => ['a'] }, { apagar: async () => false });
    await s.limparArquivos(d);
    assert.deepEqual(chamou(d, 'arquivosApagados'), []);
    const log = await capturarLog(() => s.limparArquivos(deps({ arquivosParaApagar: () => Promise.reject(new RangeError('x')) })));
    assert.deepEqual(log, [['arquivos: falha ao apagar', 'RangeError']]);
  });
  it('fila vazia ou anexos desligados: nada a fazer', async () => {
    const d = deps();
    await s.limparArquivos(d);
    assert.deepEqual(d.armazem.chamadas, []);
    await s.limparArquivos({ ...d, armazem: null });
  });
});

describe('registro do que o admin faz', () => {
  const acoes = (d: Deps) => d.auditoria.chamadas.map(([, quem, acao, alvo, detalhe]) => [quem, acao, alvo, detalhe]);
  it('abrir, anotar, responder, alterar, suspender e liberar ficam registrados', async () => {
    const d = deps({
      lerComoAdmin: async () => chamadoAdmin({ id, mensagens: [{ ...msg({ anexos: [anexo()] }), interna: false, autor: null }] }),
    });
    await s.lerNoAtendimento(d, 'adm', { id });
    await s.atenderChamado(d, 'adm', resposta({ interna: true }));
    await s.atenderChamado(d, 'adm', resposta({ interna: false }));
    await s.alterarChamado(d, 'adm', { id, status: 'resolvido', responsavel: 'eu' });
    await s.bloquearPessoa(d, 'adm', { usuarioId: id, bloquear: true });
    await s.bloquearPessoa(d, 'adm', { usuarioId: id, bloquear: false });
    assert.deepEqual(acoes(d), [
      ['adm', 'chamado_aberto', id, { anexos: 1 }],
      ['adm', 'chamado_anotado', id, undefined],
      ['adm', 'chamado_respondido', id, undefined],
      ['adm', 'chamado_alterado', id, { status: 'resolvido', responsavel: 'eu' }],
      ['adm', 'pessoa_suspensa', id, undefined],
      ['adm', 'pessoa_liberada', id, undefined],
    ]);
  });
  it('sem conseguir registrar, o admin não vê o chamado', async () => {
    const d = { ...deps(), auditoria: { registrar: () => Promise.reject(new Error('banco')) } };
    await assert.rejects(s.lerNoAtendimento(d, 'adm', { id }));
  });
  it('chamado que não existe não deixa registro', async () => {
    const d = deps({ lerComoAdmin: async () => null });
    assert.equal(codigo(await s.lerNoAtendimento(d, 'adm', { id })), 'inexistente');
    assert.deepEqual(acoes(d), []);
  });
});

describe('dois admins ao mesmo tempo', () => {
  it('responder e alterar entram na fila de quem abriu o chamado, a mesma das respostas dela', async () => {
    const d = deps();
    await s.atenderChamado(d, 'adm', resposta({ interna: false }));
    await s.alterarChamado(d, 'adm', { id, status: 'resolvido' });
    const dona = chamadoAdmin().pessoa.id;
    assert.deepEqual(
      chamou(d, 'emFila').map(([, u]) => u),
      [dona, dona],
    );
  });
  it('conta os spams de dentro da fila, e não os de quando a tela abriu', async () => {
    const pessoa = chamadoAdmin().pessoa;
    // Na primeira leitura havia 1 spam; na fila, outro admin já marcou o segundo.
    let leituras = 0;
    const d = deps({ lerComoAdmin: async () => chamadoAdmin({ id, pessoa: { ...pessoa, spam: leituras++ ? 2 : 1 } }) });
    await s.alterarChamado(d, 'adm', { id, status: 'spam' });
    assert.equal(chamou(d, 'bloquear').length, 1);
  });
});
