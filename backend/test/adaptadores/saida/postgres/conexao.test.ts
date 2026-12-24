import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ignorarAviso, opcoesDoBanco } from '../../../../src/adaptadores/saida/postgres/conexao.ts';

describe('opcoesDoBanco/3', () => {
  it('com certificado, exige conexão cifrada e conferida', () => {
    assert.deepEqual(opcoesDoBanco('postgresql://u:s@db.example:5432/x', 'PEM', 10).ssl, { ca: 'PEM', rejectUnauthorized: true });
  });
  it('sem certificado (dev), conexão comum', () => {
    assert.equal('ssl' in opcoesDoBanco('postgresql://127.0.0.1:54322/x', undefined, 1), false);
  });
  it('desliga consultas preparadas só no pooler em modo transação (6543)', () => {
    assert.equal(opcoesDoBanco('postgresql://db.example:6543/x', undefined, 1).prepare, false);
    assert.equal(opcoesDoBanco('postgresql://db.example:5432/x', undefined, 1).prepare, true);
  });
  it('avisos do Postgres são ignorados', () => assert.equal(ignorarAviso(), undefined));
});
