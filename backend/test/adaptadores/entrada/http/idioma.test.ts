import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { idiomaDoPedido, noIdioma, traduzir } from '../../../../src/adaptadores/entrada/http/idioma.ts';
import { MENSAGENS } from '../../../../src/adaptadores/entrada/http/mensagens.ts';

const com = (idioma?: string) => idiomaDoPedido(new Request('http://x', { headers: idioma ? { 'Accept-Language': idioma } : {} }));

describe('idiomaDoPedido/1', () => {
  it('inglês e espanhol, com ou sem região; o resto é português', () => {
    assert.deepEqual(['en', 'en-US,en;q=0.9', 'ES', 'es-419', 'pt-BR', 'fr', undefined].map(com), [
      'en',
      'en',
      'es',
      'es',
      'pt',
      'pt',
      'pt',
    ]);
  });
});

describe('traduzir/2', () => {
  it('nome de arquivo volta como veio, mesmo com números', () => {
    const m = 'O envio de "foto 12.png" não terminou. Anexe de novo.';
    assert.equal(traduzir(m, 'en'), 'The upload of "foto 12.png" did not finish. Attach it again.');
  });
  it('devolve os números na mesma ordem', () => {
    assert.equal(traduzir('Use um tempo entre 5 segundos e 30 minutos.', 'en'), 'Use a time between 5 seconds and 30 minutes.');
    assert.equal(traduzir('Use até 80 caracteres.', 'es'), 'Usa hasta 80 caracteres.');
  });
  it('mensagem sem tradução fica como está', () => assert.equal(traduzir('Outra coisa.', 'en'), 'Outra coisa.'));
});

describe('noIdioma/2', () => {
  const erro = { erro: 'dados_invalidos', campos: { nome: 'Informe seu nome.' } };
  it('traduz só as mensagens de campo de um erro', () => {
    assert.deepEqual(noIdioma(erro, 'es'), { erro: 'dados_invalidos', campos: { nome: 'Escribe tu nombre.' } });
    assert.equal(noIdioma(erro, 'pt'), erro);
    for (const corpo of [{ ok: true }, { erro: 'falha' }]) assert.equal(noIdioma(corpo, 'en'), corpo);
  });
});

describe('MENSAGENS', () => {
  const RAIZ = join(import.meta.dirname, '../../../../src');
  /** Textos entre aspas que são mensagens de campo, com `#` no lugar de números e variáveis. */
  const mensagens = (pasta: string, padrao: RegExp): string[] =>
    readdirSync(join(RAIZ, pasta), { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts'))
      .flatMap((f) => [...readFileSync(join(RAIZ, pasta, f), 'utf8').matchAll(padrao)])
      .map((m) => (m[1] ?? m[2])!.replace(/"?\$\{[^}]*\}"?|\d+/g, '#'));
  it('toda mensagem das regras e dos casos de uso está em inglês e espanhol', () => {
    const PADRAO = /'(\p{Lu}[^'\n]*[.?])'|`(\p{Lu}[^`\n]*\.)`/gu;
    const usadas = new Set([...mensagens('dominio', PADRAO), ...mensagens('aplicacao', PADRAO)]);
    assert.ok(usadas.size > 60);
    assert.deepEqual(
      [...usadas].filter((m) => !MENSAGENS[m]),
      [],
    );
    assert.deepEqual(
      Object.keys(MENSAGENS).filter((m) => !usadas.has(m)),
      [],
    );
  });
  it('as traduções têm os mesmos números', () => {
    const n = (t: string) => t.split('#').length;
    for (const [pt, { en, es }] of Object.entries(MENSAGENS)) assert.deepEqual([n(en), n(es)], [n(pt), n(pt)], pt);
  });
});
