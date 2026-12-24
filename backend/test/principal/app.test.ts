// A API montada com as peças reais: banco local de verdade e fetch falso no lugar do Auth.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarApi, criarLimpeza } from '../../src/principal/app.ts';
import { lerConfig } from '../../src/principal/config.ts';
import { chaveDoLimite } from '../../src/dominio/limites/regras.ts';
import { conectar } from '../support/banco.ts';
import { CABECALHO_IP, lerResposta, pedido } from '../support/conn.ts';
import { fetchFalso, respostaJson } from '../support/fakes.ts';

const env = {
  MALUVYA_DB_URL: 'postgresql://na-conexao-injetada',
  SUPABASE_URL: 'http://supabase.teste',
  SUPABASE_ANON_KEY: 'anon',
  MALUVYA_CABECALHO_IP: CABECALHO_IP,
};
const config = (extra: Record<string, string> = {}) => lerConfig({ ...env, ...extra });

describe('criarApi/2', () => {
  it('liga o roteador ao Auth pela URL configurada', async () => {
    const f = fetchFalso(() => respostaJson(401, { error_code: 'bad_jwt' }));
    const api = criarApi(config(), { sql: conectar(), fetch: f });
    const r = await lerResposta(await api(pedido('/contas/sessao', { origem: null, bearer: 'x' })));
    assert.equal(r.status, 401);
    assert.equal(f.pedidos[0]?.url, 'http://supabase.teste/auth/v1/user');
  });

  it('usa o banco de verdade no limite por IP', async () => {
    const f = fetchFalso(() => respostaJson(200, {}));
    const api = criarApi(config({ MALUVYA_LIMITE_IP: '1' }), { sql: conectar(), fetch: f });
    const ip = `teste-app-${crypto.randomUUID()}`;
    const corpo = { email: 'a@example.com' };
    assert.equal((await api(pedido('/contas/reenviar', { corpo, ip }))).status, 200);
    assert.equal((await api(pedido('/contas/reenviar', { corpo, ip }))).status, 429);
    await conectar()`delete from public.limites_auth where chave = ${await chaveDoLimite('ip', ip)}`;
  });

  it('checa senha vazada no HIBP antes do cadastro', async () => {
    const f = fetchFalso((url) => (url.includes('pwnedpasswords') ? new Response('') : respostaJson(200, {})));
    const api = criarApi(config(), { sql: conectar(), fetch: f });
    const cadastro = { nome: 'Ana', email: 'a@example.com', senha: 'uma frase longa', maiorDeIdade: true, aceite: true };
    assert.equal((await api(pedido('/contas/cadastro', { corpo: cadastro, ip: crypto.randomUUID() }))).status, 200);
    assert.deepEqual(
      f.pedidos.map((p) => new URL(p.url).host),
      ['api.pwnedpasswords.com', 'supabase.teste'],
    );
  });

  it('com a chave secreta, repassa ao Auth o IP de quem pediu', async () => {
    const f = fetchFalso(() => respostaJson(401, {}));
    const api = criarApi(config({ SUPABASE_SECRET_KEY: 'sb_secret_x' }), { sql: conectar(), fetch: f });
    await api(pedido('/contas/sessao', { origem: null, bearer: 'x', ip: '10.0.0.8' }));
    const h = f.pedidos[0]?.init.headers as Record<string, string>;
    assert.deepEqual([h.apikey, h['Sb-Forwarded-For']], ['sb_secret_x', '10.0.0.8']);
  });

  it('/saude confere o banco de verdade', async () => {
    const api = criarApi(config(), { sql: conectar(), fetch: fetchFalso(() => respostaJson(200, {})) });
    assert.equal((await api(pedido('/saude', { origem: null }))).status, 200);
  });
});

describe('criarLimpeza/2', () => {
  it('sem a chave secreta, não toca em nada', async () => {
    const f = fetchFalso(() => respostaJson(200, []));
    await criarLimpeza(config(), { sql: conectar(), fetch: f })();
    assert.deepEqual(f.pedidos, []);
  });
});
