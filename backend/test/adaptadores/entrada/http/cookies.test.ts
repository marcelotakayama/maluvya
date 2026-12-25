import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COOKIE_ACESSO,
  COOKIE_RENOVACAO,
  cookie,
  cookiesApagados,
  cookiesDaSessao,
  lerCookies,
  nomesDosCookies,
  VIDA_RENOVACAO,
} from '../../../../src/adaptadores/entrada/http/cookies.ts';
import { sessao } from '../../../support/fabrica.ts';

describe('lerCookies/1', () => {
  it('lê pares nome=valor separados por ponto e vírgula', () => {
    assert.deepEqual(lerCookies('a=1; b=2;c=x=y'), { a: '1', b: '2', c: 'x=y' });
  });

  it('ignora partes sem nome e cabeçalho ausente', () => {
    assert.deepEqual(lerCookies('=1; solto; ok=2'), { ok: '2' });
    assert.deepEqual(lerCookies(null), {});
  });
});

describe('cookie/4', () => {
  it('é HttpOnly, Secure, SameSite=Lax e limitado ao caminho da função', () => {
    assert.equal(cookie('n', 'v', 60, '/contas'), 'n=v; Path=/contas; Max-Age=60; HttpOnly; Secure; SameSite=Lax');
  });
});

describe('nomesDosCookies/1', () => {
  it('em produção levam __Host-, que impede um subdomínio vizinho de pôr o próprio cookie', () => {
    assert.deepEqual(nomesDosCookies({ caminho: '/', host: true }), { acesso: '__Host-mlv_at', renovacao: '__Host-mlv_rt' });
    assert.deepEqual(nomesDosCookies({ caminho: '/', host: false }), { acesso: COOKIE_ACESSO, renovacao: COOKIE_RENOVACAO });
  });
});

describe('cookiesDaSessao/2', () => {
  it('acesso vive o tempo do token; renovação, 30 dias', () => {
    const s = sessao({ acesso: 'at', renovacao: 'rt', expiraEm: 900 });
    assert.deepEqual(cookiesDaSessao(s, { caminho: '/p', host: false }), [
      cookie(COOKIE_ACESSO, 'at', 900, '/p'),
      cookie(COOKIE_RENOVACAO, 'rt', VIDA_RENOVACAO, '/p'),
    ]);
  });
});

describe('cookiesApagados/1', () => {
  it('apaga os dois cookies com Max-Age=0', () => {
    assert.deepEqual(cookiesApagados({ caminho: '/p', host: false }), [
      cookie(COOKIE_ACESSO, '', 0, '/p'),
      cookie(COOKIE_RENOVACAO, '', 0, '/p'),
    ]);
  });
});
