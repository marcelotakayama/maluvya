import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CodigoErro } from '../../../../src/aplicacao/contas/index.ts';
import { cabecalhosCors, corpoDoErro, json, statusDoErro } from '../../../../src/adaptadores/entrada/http/resposta.ts';

describe('cabecalhosCors/2', () => {
  it('origem permitida: CORS com credenciais para ela', () => {
    const h = cabecalhosCors('https://app.example', ['https://app.example']);
    assert.equal(h.get('Access-Control-Allow-Origin'), 'https://app.example');
    assert.equal(h.get('Access-Control-Allow-Credentials'), 'true');
    assert.match(h.get('Access-Control-Allow-Headers') ?? '', /authorization/);
  });

  it('origem estranha ou ausente: sem CORS, mas sempre sem cache', () => {
    for (const origem of ['https://malicioso.example', null]) {
      const h = cabecalhosCors(origem, ['https://app.example']);
      assert.equal(h.get('Access-Control-Allow-Origin'), null);
      assert.equal(h.get('Cache-Control'), 'no-store');
      assert.equal(h.get('Vary'), 'Origin');
      assert.equal(h.get('X-Content-Type-Options'), 'nosniff');
    }
  });
});

describe('json/4', () => {
  it('serializa o corpo, mantém os cabeçalhos e acrescenta os cookies', async () => {
    const r = json(201, { a: 1 }, new Headers({ 'X-Teste': 'sim' }), ['c=1', 'd=2']);
    assert.equal(r.status, 201);
    assert.equal(r.headers.get('Content-Type'), 'application/json; charset=utf-8');
    assert.equal(r.headers.get('X-Teste'), 'sim');
    assert.deepEqual(r.headers.getSetCookie(), ['c=1', 'd=2']);
    assert.deepEqual(await r.json(), { a: 1 });
  });
});

describe('statusDoErro/1', () => {
  const esperado: Record<CodigoErro, number> = {
    dados_invalidos: 400,
    senha_vazada: 400,
    senha_fraca: 400,
    codigo_invalido: 400,
    credenciais: 401,
    nao_autenticado: 401,
    email_nao_confirmado: 403,
    sem_permissao: 403,
    segundo_fator: 403,
    proprio_papel: 400,
    usuario_inexistente: 404,
    ultimo_admin: 409,
    limite_sequencias: 409,
    limite_favoritos: 409,
    limite_anotacoes: 409,
    inexistente: 404,
    desatualizado: 409,
    limite_chamados: 429,
    chamado_repetido: 409,
    chamado_encerrado: 409,
    suporte_bloqueado: 403,
    limite_anexos: 429,
    anexos_indisponiveis: 503,
    muitas_tentativas: 429,
    falha: 502,
  };
  for (const [codigo, status] of Object.entries(esperado)) {
    it(`${codigo} -> ${status}`, () => assert.equal(statusDoErro(codigo as CodigoErro), status));
  }
});

describe('corpoDoErro/1', () => {
  it('leva os campos quando houver', () => {
    assert.deepEqual(corpoDoErro({ codigo: 'dados_invalidos', campos: { nome: 'x' } }), { erro: 'dados_invalidos', campos: { nome: 'x' } });
  });

  it('sem campos, só o código', () => {
    assert.deepEqual(corpoDoErro({ codigo: 'falha' }), { erro: 'falha' });
  });
});
