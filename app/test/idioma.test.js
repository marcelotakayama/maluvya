const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { describe, it } = require('node:test');
const ts = require('typescript');
const { ROTULOS_TRADUZIDOS } = require('../../content/src/idiomas.ts');
const en = require('../src/lib/idioma/en.ts').default;
const es = require('../src/lib/idioma/es.ts').default;
const { idiomaDaPagina } = require('../src/lib/idioma/qual.ts');

const SRC = path.join(__dirname, '../src');
const FORA = ['lib/idioma/', 'theme/'];

/** Constantes com texto guardado em português e traduzido ao mostrar. */
const CONSTANTES =
  /^(ROTULO_\w+|MENSAGEM_ERRO|TEXTO_SINAL|TITULO_FACETA|TITULO|MESES|FASE|DICA|EM_BREVE|VISOES|RESPONSAVEL|ORDEM|DEPOIS|PARTES|OPCOES)$/;
const CHAVES_DE_TEXTO = new Set(['rotulo', 'nome', 'titulo', 'texto']);

const textosDe = (no) => {
  if (ts.isStringLiteral(no) || ts.isNoSubstitutionTemplateLiteral(no)) return [no.text];
  if (ts.isConditionalExpression(no)) return [...textosDe(no.whenTrue), ...textosDe(no.whenFalse)];
  return [];
};

/** Textos de uma constante: valores soltos ou, em lista de objetos, só os campos que vão para a tela. */
function daConstante(no, achados) {
  if (ts.isAsExpression(no) || ts.isSatisfiesExpression(no)) return daConstante(no.expression, achados);
  if (ts.isArrayLiteralExpression(no)) return no.elements.forEach((e) => daConstante(e, achados));
  if (ts.isStringLiteral(no)) return achados.push(no.text);
  if (!ts.isObjectLiteralExpression(no)) return;
  const emLista = ts.isArrayLiteralExpression(no.parent);
  for (const p of no.properties) {
    if (ts.isPropertyAssignment(p) && (!emLista || CHAVES_DE_TEXTO.has(p.name.getText()))) daConstante(p.initializer, achados);
  }
}

/** Todo texto que o app pede para traduzir, com os campos que passa. */
function pedidos() {
  const achados = [];
  for (const f of fs.readdirSync(SRC, { recursive: true }).map((x) => x.replaceAll('\\', '/'))) {
    if (!/\.tsx?$/.test(f) || FORA.some((x) => f.startsWith(x))) continue;
    const arquivo = ts.createSourceFile(f, fs.readFileSync(path.join(SRC, f), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const ver = (no) => {
      if (ts.isCallExpression(no) && ['t', 'traduzirPara'].includes(no.expression.getText())) {
        const [texto, valores] = no.expression.getText() === 't' ? no.arguments : no.arguments.slice(1);
        const campos = valores && ts.isObjectLiteralExpression(valores) ? valores.properties.map((p) => p.name?.getText()) : [];
        for (const s of textosDe(texto)) achados.push({ f, texto: s, campos });
      }
      if (ts.isVariableDeclaration(no) && no.initializer && CONSTANTES.test(no.name.getText())) {
        const textos = [];
        daConstante(no.initializer, textos);
        achados.push(...textos.map((texto) => ({ f, texto, campos: null })));
      }
      ts.forEachChild(no, ver);
    };
    ver(arquivo);
  }
  return achados;
}

const camposDe = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const usados = pedidos();
const rotulos = (qual) => Object.fromEntries(Object.entries(ROTULOS_TRADUZIDOS).map(([pt, par]) => [pt, par[qual]]));

describe('textos do app', () => {
  it('o teste enxerga os textos', () => assert.ok(usados.length > 500));

  for (const [idioma, dicionario, qual] of [
    ['en', en, 0],
    ['es', es, 1],
  ]) {
    const todos = { ...rotulos(qual), ...dicionario };
    it(`${idioma}: todo texto tem tradução`, () => {
      const faltam = [...new Set(usados.filter((u) => !Object.hasOwn(todos, u.texto)).map((u) => u.texto))];
      assert.deepEqual(faltam, []);
    });
    it(`${idioma}: nenhuma tradução sobrando`, () => {
      const pedidas = new Set(usados.map((u) => u.texto));
      assert.deepEqual(
        Object.keys(dicionario).filter((k) => !pedidas.has(k)),
        [],
      );
    });
    it(`${idioma}: a tradução usa os mesmos campos do original`, () => {
      for (const [pt, traduzido] of Object.entries(todos)) assert.deepEqual(camposDe(traduzido), camposDe(pt), pt);
    });
  }

  it('cada campo do texto é preenchido por quem chama', () => {
    for (const { f, texto, campos } of usados)
      if (campos) assert.deepEqual([...campos].sort(), [...new Set(camposDe(texto))], `${f}: ${texto}`);
  });
});

describe('idiomaDaPagina/3', () => {
  const nada = { escolha: null, daConta: null, daVisita: null };
  const ingles = () => 'en';
  it('o endereço vence tudo', () => assert.equal(idiomaDaPagina('/es/pose/gato', { ...nada, escolha: 'en' }, ingles), 'es'));
  it('depois, a escolha no aparelho, a conta e a visita, nesta ordem', () => {
    assert.equal(idiomaDaPagina('/', { escolha: 'es', daConta: 'en', daVisita: 'pt' }, ingles), 'es');
    assert.equal(idiomaDaPagina('/', { escolha: null, daConta: 'es', daVisita: 'en' }, ingles), 'es');
    assert.equal(idiomaDaPagina('/posturas', { ...nada, daVisita: 'es' }, ingles), 'es');
  });
  it('sem nada, o aparelho decide', () => assert.equal(idiomaDaPagina('/conta/entrar', nada, ingles), 'en'));
  it('página que os buscadores leem fica no idioma do endereço', () => {
    for (const p of ['/posturas', '/pose/gato', '/termos', '/privacidade']) assert.equal(idiomaDaPagina(p, nada, ingles), 'pt');
  });
  it('escolha guardada que não existe é ignorada', () => assert.equal(idiomaDaPagina('/', { ...nada, escolha: 'fr' }, ingles), 'en'));
});
