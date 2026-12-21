import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lerConfig } from '../src/config.ts';

const base = { SUPABASE_URL: 'http://127.0.0.1:54321/', SUPABASE_ANON_KEY: 'anon' };

describe('lerConfig/1', () => {
  it('usa os padrões quando só o obrigatório existe', () => {
    assert.deepEqual(lerConfig(base), {
      supabaseUrl: 'http://127.0.0.1:54321',
      chavePublica: 'anon',
      origens: ['http://localhost:8081'],
      caminhoCookie: '/functions/v1/api',
      limiteIp: 60,
      limiteEmail: 5,
      janelaLimite: 900,
    });
  });

  it('lê origens separadas por vírgula, sem espaços nem vazios', () => {
    const c = lerConfig({ ...base, MALUVYA_ORIGENS: ' https://a.example , ,https://b.example' });
    assert.deepEqual(c.origens, ['https://a.example', 'https://b.example']);
  });

  it('lê os limites e ignora valores que não são inteiros positivos', () => {
    const c = lerConfig({ ...base, MALUVYA_LIMITE_IP: '10', MALUVYA_LIMITE_EMAIL: 'abc', MALUVYA_JANELA_LIMITE: '-5' });
    assert.equal(c.limiteIp, 10);
    assert.equal(c.limiteEmail, 5);
    assert.equal(c.janelaLimite, 900);
  });

  it('aceita a chave publicável no lugar da anon', () => {
    assert.equal(lerConfig({ SUPABASE_URL: 'http://x', SUPABASE_PUBLISHABLE_KEY: 'pub' }).chavePublica, 'pub');
  });

  it('falha na subida sem SUPABASE_URL', () => {
    assert.throws(() => lerConfig({ SUPABASE_ANON_KEY: 'anon' }), /SUPABASE_URL/);
  });

  it('falha na subida sem chave pública', () => {
    assert.throws(() => lerConfig({ SUPABASE_URL: 'http://x' }), /SUPABASE_ANON_KEY/);
  });
});
