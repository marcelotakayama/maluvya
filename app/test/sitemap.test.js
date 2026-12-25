const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { enderecosAbertos, robots, sitemap } = require('../sitemap');

describe('enderecosAbertos/1', () => {
  it('só o que abre sem conta, com as posturas em ordem', () => {
    const paginas = [
      'pose\\gato.html',
      'pose/aguia.html',
      'posturas.html',
      'en/posturas.html',
      'es\\pose\\gato.html',
      'en/pose/[slug].html',
      'conta/entrar.html',
      'pose/[slug].html',
      'index.html',
    ];
    assert.deepEqual(enderecosAbertos(paginas), [
      '/en/posturas',
      '/es/pose/gato',
      '/pose/aguia',
      '/pose/gato',
      '/posturas',
      '/termos',
      '/privacidade',
    ]);
  });
});

describe('sitemap/2 e robots/1', () => {
  it('usam o endereço público', () => {
    assert.match(sitemap('https://app.example', ['pose/gato.html']), /<loc>https:\/\/app\.example\/pose\/gato<\/loc>/);
    assert.match(robots('https://app.example'), /^Sitemap: https:\/\/app\.example\/sitemap\.xml$/m);
  });
});
