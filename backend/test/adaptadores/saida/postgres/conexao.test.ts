import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { exigirCertificado, ignorarAviso, opcoesDoBanco } from '../../../../src/adaptadores/saida/postgres/conexao.ts';

describe('exigirCertificado/2', () => {
  it('banco fora desta máquina sem certificado é recusado, sem mostrar o endereço', () => {
    assert.throws(
      () => exigirCertificado('postgresql://u:segredo@db.example:5432/x', undefined),
      (e: Error) => /MALUVYA_DB_CA/.test(e.message) && !/segredo|db\.example/.test(e.message),
    );
  });
  it('com certificado, ou nesta máquina, passa', () => {
    exigirCertificado('postgresql://u:s@db.example:5432/x', 'PEM');
    for (const h of ['localhost', '127.0.0.1', '[::1]']) exigirCertificado(`postgresql://u:s@${h}:54322/x`, undefined);
  });
});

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
