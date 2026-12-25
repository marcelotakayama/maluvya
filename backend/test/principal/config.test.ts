import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CABECALHO_IP_REMOTO } from '../../src/adaptadores/entrada/http/servidor.ts';
import { lerConfig } from '../../src/principal/config.ts';

const base = { MALUVYA_DB_URL: 'postgresql://banco', SUPABASE_URL: 'http://127.0.0.1:54321/', SUPABASE_PUBLISHABLE_KEY: 'pub' };

describe('lerConfig/1', () => {
  it('usa os padrões quando só o obrigatório existe', () => {
    assert.deepEqual(lerConfig(base), {
      porta: 4000,
      dbUrl: 'postgresql://banco',
      supabaseUrl: 'http://127.0.0.1:54321',
      chavePublica: 'pub',
      chaveSecreta: undefined,
      arquivosUrl: 'http://127.0.0.1:54321',
      dbCa: undefined,
      origens: ['http://localhost:8081'],
      caminhoCookie: '/',
      cookieHost: false,
      cabecalhoIp: CABECALHO_IP_REMOTO,
      limiteIp: 60,
      alertaUrl: undefined,
      limiteGeral: 300,
      limiteEmail: 5,
      limiteConta: 50,
      tempoDeEnvio: 1500,
      janelaLimite: 900,
    });
  });

  it('lê a porta, inclusive 0 (qualquer livre), e ignora valores inválidos', () => {
    assert.equal(lerConfig({ ...base, PORT: '8080' }).porta, 8080);
    assert.equal(lerConfig({ ...base, PORT: '0' }).porta, 0);
    for (const PORT of ['', 'abc', '-1', '70000', '1.5']) assert.equal(lerConfig({ ...base, PORT }).porta, 4000, PORT);
  });

  it('aceita DATABASE_URL e SUPABASE_ANON_KEY como alternativas', () => {
    const c = lerConfig({ DATABASE_URL: 'postgresql://outro', SUPABASE_URL: 'http://x', SUPABASE_ANON_KEY: 'anon' });
    assert.deepEqual([c.dbUrl, c.chavePublica], ['postgresql://outro', 'anon']);
  });

  it('lê origens separadas por vírgula, sem espaços nem vazios', () => {
    const c = lerConfig({ ...base, MALUVYA_ORIGENS: ' https://a.example , ,https://b.example' });
    assert.deepEqual(c.origens, ['https://a.example', 'https://b.example']);
  });

  it('o cabeçalho de IP da hospedagem vem em minúsculas', () => {
    assert.equal(lerConfig({ ...base, MALUVYA_CABECALHO_IP: 'Fly-Client-IP' }).cabecalhoIp, 'fly-client-ip');
  });

  it('lê os limites e ignora valores que não são inteiros positivos', () => {
    const c = lerConfig({ ...base, MALUVYA_LIMITE_IP: '10', MALUVYA_LIMITE_EMAIL: 'abc', MALUVYA_JANELA_LIMITE: '-5' });
    assert.deepEqual([c.limiteIp, c.limiteEmail, c.janelaLimite], [10, 5, 900]);
  });

  it('o endereço dos anexos pode ser outro (celular na rede local), sem barra no fim', () => {
    assert.equal(lerConfig({ ...base, MALUVYA_ARQUIVOS_URL: 'http://192.168.0.2:54321/' }).arquivosUrl, 'http://192.168.0.2:54321');
  });

  it('lê o caminho dos cookies', () => {
    assert.equal(lerConfig({ ...base, MALUVYA_CAMINHO_COOKIE: '/api/contas' }).caminhoCookie, '/api/contas');
  });

  for (const falta of ['MALUVYA_DB_URL', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'] as const) {
    it(`falha na subida sem ${falta}`, () => {
      const env: Record<string, string | undefined> = { ...base, [falta]: undefined };
      assert.throws(() => lerConfig(env), new RegExp(falta));
    });
  }
});

describe('lerConfig/1 · produção', () => {
  const producao = {
    ...base,
    NODE_ENV: 'production',
    SUPABASE_URL: 'https://projeto.supabase.co',
    SUPABASE_SECRET_KEY: 'sb_secret_teste',
    MALUVYA_ORIGENS: 'https://app.example',
    MALUVYA_CABECALHO_IP: 'fly-client-ip',
    MALUVYA_DB_CA: 'linha1\\nlinha2',
  };

  it('sobe com tudo no lugar, e o certificado de uma linha volta a ter quebras', () => {
    const c = lerConfig(producao);
    assert.deepEqual([c.chaveSecreta, c.dbCa, c.cookieHost], ['sb_secret_teste', 'linha1\nlinha2', true]);
  });

  for (const [nome, valor] of [
    ['MALUVYA_ORIGENS', undefined],
    ['MALUVYA_ORIGENS', ' , '],
    ['MALUVYA_ORIGENS', 'https://app.example,http://localhost:8081'],
    ['SUPABASE_URL', 'http://projeto.example'],
    ['MALUVYA_ARQUIVOS_URL', 'http://arquivos.example'],
    ['SUPABASE_SECRET_KEY', undefined],
    ['SUPABASE_SECRET_KEY', 'sb_publishable_x'],
    ['MALUVYA_CABECALHO_IP', undefined],
    ['MALUVYA_DB_CA', undefined],
    ['MALUVYA_CAMINHO_COOKIE', '/api'],
  ] as const) {
    it(`não sobe com ${nome} = ${valor ?? 'ausente'}`, () => {
      assert.throws(() => lerConfig({ ...producao, [nome]: valor }), new RegExp(nome));
    });
  }

  it('lista todos os problemas de uma vez, sem mostrar valores', () => {
    assert.throws(
      () => lerConfig({ ...base, NODE_ENV: 'production', SUPABASE_SECRET_KEY: 'valor-que-nao-pode-vazar' }),
      (e: Error) => e.message.split('\n').length === 7 && !e.message.includes('valor-que-nao-pode-vazar'),
    );
  });
});
