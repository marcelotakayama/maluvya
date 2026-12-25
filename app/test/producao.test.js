const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { ehProducao, problemasDeProducao } = require('../producao');

const certo = {
  EXPO_PUBLIC_CONTA_API: 'https://api.example',
  EXPO_PUBLIC_CONTA_API_WEB: 'https://api.example',
  EXPO_PUBLIC_SITE_URL: 'https://app.example',
  EXPO_PUBLIC_CONTATO_EMAIL: 'contato@example.com',
};

describe('problemasDeProducao/1', () => {
  it('aceita tudo em https, com contato e imagens no bundle', () => assert.deepEqual(problemasDeProducao(certo), []));
  it('aponta cada variável ausente ou de desenvolvimento', () => {
    assert.equal(problemasDeProducao({}).length, 4);
    for (const [nome, valor] of [
      ['EXPO_PUBLIC_CONTA_API', 'http://192.168.0.10:4000'],
      ['EXPO_PUBLIC_CONTA_API_WEB', 'https://'],
      ['EXPO_PUBLIC_SITE_URL', 'http://localhost:8081'],
      ['EXPO_PUBLIC_IMAGENS_URL', 'http://192.168.0.10:8787'],
      ['EXPO_PUBLIC_CONTATO_EMAIL', 'contato'],
    ]) {
      const erros = problemasDeProducao({ ...certo, [nome]: valor });
      assert.ok(erros.length === 1 && erros[0].startsWith(nome), nome);
    }
  });
});

describe('ehProducao/1', () => {
  it('perfil production do EAS ou MALUVYA_PRODUCAO=1', () => {
    assert.deepEqual(
      [{ EAS_BUILD_PROFILE: 'production' }, { MALUVYA_PRODUCAO: '1' }, { EAS_BUILD_PROFILE: 'preview' }, {}].map(ehProducao),
      [true, true, false, false],
    );
  });
});
