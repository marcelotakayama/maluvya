const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { comPolitica, hashesDosScripts, origensDoAmbiente, politica } = require('../csp');

const vazio = { api: null, arquivos: null, imagens: null };
const diretiva = (csp, nome) => csp.split('; ').find((d) => d.startsWith(`${nome} `));

describe('hashesDosScripts/1', () => {
  it('conta cada script embutido uma vez e ignora os que têm src', () => {
    const html = '<script>a()</script><script type="module">a()</script><script src="/x.js" defer></script><script></script>';
    // echo -n 'a()' | openssl dgst -sha256 -binary | base64
    assert.equal(hashesDosScripts(html).length, 1);
    assert.match(hashesDosScripts(html)[0], /^'sha256-[A-Za-z0-9+/]{43}='$/);
  });
  it('um caractere a mais muda o hash', () =>
    assert.notDeepEqual(hashesDosScripts('<script>a()</script>'), hashesDosScripts('<script>a() </script>')));
});

describe('origensDoAmbiente/1', () => {
  it('fica só com a origem, e null no que não foi definido', () => {
    const env = { EXPO_PUBLIC_CONTA_API_WEB: 'https://api.example.com/v1/', MALUVYA_ARQUIVOS_URL: 'https://x.supabase.co' };
    assert.deepEqual(origensDoAmbiente(env), { api: 'https://api.example.com', arquivos: 'https://x.supabase.co', imagens: null });
  });
});

describe('politica/2', () => {
  it('nunca libera script embutido nem eval', () => {
    const script = diretiva(politica(["'sha256-x'"], vazio), 'script-src');
    assert.equal(script, "script-src 'self' 'sha256-x'");
  });
  it('a página só chama a API e o servidor de arquivos', () => {
    const csp = politica([], { api: 'https://api.a', arquivos: 'https://arq.a', imagens: 'https://img.a' });
    assert.equal(diretiva(csp, 'connect-src'), "connect-src 'self' https://api.a https://arq.a");
    assert.equal(diretiva(csp, 'img-src'), "img-src 'self' data: blob: https://arq.a https://img.a");
  });
  it('o que não foi citado é proibido, inclusive abrir o site dentro de outro', () => {
    const csp = politica([], vazio);
    assert.ok(csp.startsWith("default-src 'none'"));
    assert.equal(diretiva(csp, 'frame-ancestors'), "frame-ancestors 'none'");
  });
});

describe('comPolitica/2', () => {
  it('troca só a linha da CSP', () => {
    assert.equal(
      comPolitica('/*\n  X: 1\n  Content-Security-Policy: velha\n  Y: 2\n', "script-src 'self'"),
      "/*\n  X: 1\n  Content-Security-Policy: script-src 'self'\n  Y: 2\n",
    );
  });
  it('sem a linha, para o build', () => assert.throws(() => comPolitica('/*\n  X: 1\n', 'x'), /Content-Security-Policy/));
});
