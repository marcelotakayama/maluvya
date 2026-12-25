import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validar } from '../../../src/dominio/contas/regras.ts';
import * as s from '../../../src/dominio/suporte/regras.ts';
import { pedidoChamado, PNG, situacao } from '../../support/fabrica.ts';

const e = s.esquemasSuporte;
const campos = (r: { ok: boolean; erro?: { campos?: Record<string, string> } }) => (r.ok ? null : r.erro?.campos);
const bytes = (t: string) => Uint8Array.from(t, (c) => c.charCodeAt(0));

describe('temConteudo/1', () => {
  it('aceita um relato e recusa enchimento', () => {
    assert.equal(s.temConteudo('O app fechou sozinho'), true);
    assert.equal(s.temConteudo('aaaaaaaaaaaaaaaaaaaaaaaaa bb cc'), false);
    assert.equal(s.temConteudo('teste teste teste teste teste'), false);
    assert.equal(s.temConteudo('12345 67890 !!!! ???? 11111'), false);
  });
});

describe('impressaoDoTexto/1', () => {
  it('ignora acento, caixa e pontuação', async () => {
    assert.equal(await s.impressaoDoTexto('Olá, NÃO abre!!'), await s.impressaoDoTexto('ola nao  abre'));
    assert.notEqual(await s.impressaoDoTexto('ola'), await s.impressaoDoTexto('tchau'));
  });
});

describe('conteudoConfere/2', () => {
  const casos: [string, Uint8Array][] = [
    ['image/png', PNG],
    ['image/jpeg', bytes('\xFF\xD8\xFF\xE0')],
    ['image/gif', bytes('GIF89a')],
    ['image/webp', bytes('RIFF1234WEBPVP8 ')],
    ['application/pdf', bytes('%PDF-1.7')],
    ['video/webm', bytes('\x1A\x45\xDF\xA3')],
    ['video/mp4', bytes('\0\0\0\x20ftypisom')],
    ['video/quicktime', bytes('\0\0\0\x14ftypqt  ')],
  ];
  for (const [tipo, comeco] of casos) {
    it(`${tipo}: reconhece o de verdade e recusa HTML disfarçado`, () => {
      assert.equal(s.conteudoConfere(tipo, comeco), true);
      assert.equal(s.conteudoConfere(tipo, bytes('<html><script>')), false);
    });
  }
  it('tipo fora da lista: nunca', () => assert.equal(s.conteudoConfere('text/html', bytes('<html>')), false));
});

describe('esquemasSuporte', () => {
  it('abrir: descrição obrigatória e com conteúdo', () => {
    const pouco = { descricao: 'Conte com um pouco mais de detalhe o que aconteceu.' };
    assert.equal(validar(e.abrir, pedidoChamado()).ok, true);
    for (const descricao of [undefined, '', 'curto', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'])
      assert.deepEqual(campos(validar(e.abrir, pedidoChamado({ descricao }))), pouco);
  });
  it('abrir: tipo conhecido e até 5 anexos', () => {
    assert.deepEqual(campos(validar(e.abrir, pedidoChamado({ categoria: 'x' }))), { categoria: 'Escolha o tipo do chamado.' });
    assert.deepEqual(campos(validar(e.abrir, pedidoChamado({ anexos: Array.from({ length: 6 }, () => crypto.randomUUID()) }))), {
      anexos: 'Envie até 5 arquivos por mensagem.',
    });
  });
  it('anexo: tipo, tamanho por tipo e nome aparado', () => {
    const tipo = { anexos: 'Envie imagem (JPG, PNG, WebP, GIF), vídeo (MP4, MOV, WebM) ou PDF.' };
    assert.deepEqual(campos(validar(e.anexo, { nome: 'a.svg', tipo: 'image/svg+xml', tamanho: 1 })), tipo);
    assert.deepEqual(campos(validar(e.anexo, { nome: 'a', tipo: 'toString', tamanho: 1 })), tipo);
    assert.deepEqual(campos(validar(e.anexo, { nome: 'a.png', tipo: 'image/png', tamanho: 11 * 1024 * 1024 })), {
      anexos: 'Esse arquivo passa de 10 MB.',
    });
    assert.equal(validar(e.anexo, { nome: 'v.mp4', tipo: 'video/mp4', tamanho: 11 * 1024 * 1024 }).ok, true);
    const r = validar(e.anexo, { nome: `${'x'.repeat(200)}.png`, tipo: 'image/png', tamanho: 1 });
    assert.equal(r.ok && r.valor.nome.length === 150 && r.valor.nome.endsWith('.png'), true);
  });
  it('listar: lê os filtros da URL, com padrões', () => {
    const r = validar(e.listar, { status: 'aberto,spam', suspeitos: 'true', pagina: '2' });
    assert.deepEqual(r.ok && r.valor, {
      status: ['aberto', 'spam'],
      categoria: [],
      prioridade: [],
      responsavel: 'todos',
      suspeitos: true,
      busca: '',
      ordem: 'recentes',
      pagina: 2,
    });
    assert.equal(validar(e.listar, { suspeitos: 'false', status: '' }).ok, true);
    assert.equal(validar(e.listar, { status: 'x' }).ok, false);
  });
  it('alterar: suspeito só pode ser desmarcado', () => {
    assert.equal(validar(e.alterar, { id: crypto.randomUUID(), suspeito: false }).ok, true);
    assert.equal(validar(e.alterar, { id: crypto.randomUUID(), suspeito: true }).ok, false);
  });
});

describe('motivoParaRecusar/1', () => {
  const codigo = (a: Parameters<typeof situacao>[0], papel: 'aluno' | 'professor' | 'admin' = 'aluno') =>
    s.motivoParaRecusar(situacao(a), papel)?.codigo;
  it('ninguém bloqueado, repetindo ou acima do limite passa', () => {
    assert.equal(codigo({}), undefined);
    assert.equal(codigo({ emAndamento: 4, ultimas24h: 4 }), undefined);
    assert.equal(codigo({ bloqueado: true }), 'suporte_bloqueado');
    assert.equal(codigo({ repetido: true }), 'chamado_repetido');
    assert.equal(codigo({ emAndamento: 5 }), 'limite_chamados');
    assert.equal(codigo({ ultimas24h: 5 }), 'limite_chamados');
  });
  it('professor e admin relatam ajustes: cabem mais chamados, mas não sem fim', () => {
    for (const papel of ['professor', 'admin'] as const) {
      assert.equal(codigo({ emAndamento: 29, ultimas24h: 29 }, papel), undefined);
      assert.equal(codigo({ emAndamento: 30 }, papel), 'limite_chamados');
      assert.equal(codigo({ ultimas24h: 30 }, papel), 'limite_chamados');
      assert.equal(codigo({ bloqueado: true }, papel), 'suporte_bloqueado');
    }
  });
});

describe('sinaisDeAbuso/2 e ehSuspeito/1', () => {
  const sinais = (texto: string, a: Parameters<typeof situacao>[0] = {}) => s.sinaisDeAbuso(texto, situacao(a));
  it('relato comum não tem sinal', () => assert.deepEqual(sinais('O app fechou sozinho, veja https://exemplo.com'), []));
  it('sinais fortes bastam sozinhos', () => {
    for (const x of [sinais('http://a http://b www.c'), sinais('oi', { iguaisDeOutros: 1 }), sinais('oi', { spam: 1 })])
      assert.equal(s.ehSuspeito(x), true);
  });
  it('sinais fracos só em dupla', () => {
    const grito = 'SOCORRO MEU APLICATIVO NÃO ABRE DE JEITO NENHUM FAZ DIAS';
    assert.deepEqual(sinais(grito), ['gritado']);
    assert.equal(s.ehSuspeito(sinais(grito)), false);
    assert.equal(s.ehSuspeito(sinais('oi', { horasDeConta: 0.5 })), false);
    assert.deepEqual(sinais(grito, { horasDeConta: 0.5, ultimas24h: 2 }), ['conta_nova', 'gritado', 'rajada']);
    assert.equal(s.ehSuspeito(sinais(grito, { horasDeConta: 0.5 })), true);
  });
  it('texto sem letras não quebra', () => assert.deepEqual(sinais('123'), []));
});

describe('statusAposResposta/1', () => {
  it('tira da espera, reabre o resolvido e respeita o encerrado', () => {
    assert.deepEqual(s.STATUS_CHAMADO.map(s.statusAposResposta), ['aberto', 'em_atendimento', 'em_atendimento', 'aberto', null, null]);
  });
});
