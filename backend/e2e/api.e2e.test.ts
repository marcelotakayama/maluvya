// Ponta a ponta: sobe o serviço de verdade (src/principal/main.ts) numa porta livre e o usa
// contra o Supabase local (Postgres, Auth e Mailpit). Rodar: npm run test:e2e (com `npm run db:start`).
// Simula o navegador (Origin + cookies) e o app nativo (sem Origin, token no corpo).
// Usuários com e-mail aleatório em example.com; os códigos são lidos no Mailpit.
// Os testes de um arquivo rodam em ordem, e cada `describe` depende só do próprio estado.
import assert from 'node:assert/strict';
import { execSync, spawn, type ChildProcess } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import postgres from 'postgres';

const SUPABASE = process.env.MALUVYA_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const BANCO = process.env.MALUVYA_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const MAILPIT = process.env.MALUVYA_MAILPIT ?? 'http://127.0.0.1:54324';
const AUTH = `${SUPABASE}/auth/v1`;
const CHAVE = process.env.MALUVYA_CHAVE_PUBLICA ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
/** A chave secreta nunca fica no código: vem do ambiente ou do Supabase local que está no ar. */
function chaveSecretaLocal(): string {
  const saida = execSync('npx supabase status -o env', {
    cwd: new URL('../..', import.meta.url),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const chave = saida.match(/^SECRET_KEY="?([^"\r\n]+)/m)?.[1];
  if (!chave) throw new Error('o Supabase local não informou a SECRET_KEY: rode npm run db:start');
  return chave;
}
const CHAVE_SECRETA = process.env.MALUVYA_CHAVE_SECRETA ?? chaveSecretaLocal();
const ORIGEM = 'http://localhost:8081';
/** Cabeçalho de IP que o serviço confia nos testes, para cada execução ter a própria conta no limite. */
const CABECALHO_IP = 'x-ip-teste';

let API = '';
/** Raiz do serviço (rotas fora de /contas, como /admin). */
let RAIZ = '';
let servico: ChildProcess;

before(async () => {
  servico = spawn(process.execPath, ['src/principal/main.ts'], {
    env: {
      ...process.env,
      PORT: '0',
      MALUVYA_DB_URL: BANCO,
      SUPABASE_URL: SUPABASE,
      SUPABASE_PUBLISHABLE_KEY: CHAVE,
      SUPABASE_SECRET_KEY: CHAVE_SECRETA,
      MALUVYA_ORIGENS: ORIGEM,
      MALUVYA_CABECALHO_IP: CABECALHO_IP,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const porta = await new Promise<string>((ok, erro) => {
    let saida = '';
    servico.stdout?.on('data', (b: Buffer) => {
      saida += b.toString();
      const m = saida.match(/ouvindo na porta (\d+)/);
      if (m?.[1]) ok(m[1]);
    });
    servico.on('exit', (codigo) => erro(new Error(`o serviço saiu antes de subir (código ${codigo})`)));
  });
  RAIZ = `http://127.0.0.1:${porta}`;
  API = `${RAIZ}/contas`;
});

after(async () => {
  servico.kill('SIGTERM');
  // As contas desta execução não ficam no banco de desenvolvimento.
  const sql = postgres(BANCO);
  await sql`delete from auth.users where email in ${sql([...criados])}`;
  await sql.end();
});

// IP inventado por execução: a API limita pedidos por IP, e cada execução precisa da própria conta.
const ipAleatorio = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join('.')}`;
const IP_TESTE = ipAleatorio();
const criados = new Set<string>();
const emailNovo = (prefixo: string) => {
  const email = `${prefixo}-${crypto.randomUUID().slice(0, 8)}@example.com`;
  criados.add(email);
  return email;
};
const senha = `Ioga-${crypto.randomUUID()}`;

type Corpo = Record<string, unknown> | null;
type Opcoes = { idioma?: string; origem?: string | null; ip?: string; bearer?: string; jarro?: Jarro | null };

/** Cookies de um "navegador". */
class Jarro {
  mapa = new Map<string, string>();
  guardar(r: Response) {
    for (const c of r.headers.getSetCookie()) {
      const [par = '', ...attrs] = c.split(';');
      const nome = par.slice(0, par.indexOf('='));
      const valor = par.slice(par.indexOf('=') + 1);
      if (attrs.some((a) => /max-age=0\b/i.test(a.trim())) || valor === '') this.mapa.delete(nome);
      else this.mapa.set(nome, valor);
    }
  }
  cabecalho() {
    return [...this.mapa].map(([k, v]) => `${k}=${v}`).join('; ');
  }
}

async function chamar(rota: string, corpo?: unknown, o: Opcoes = {}) {
  const origem = o.origem === undefined ? ORIGEM : o.origem;
  const h: Record<string, string> = { [CABECALHO_IP]: o.ip ?? IP_TESTE };
  if (origem) h.Origin = origem;
  if (corpo !== undefined) h['Content-Type'] = 'application/json';
  if (o.idioma) h['Accept-Language'] = o.idioma;
  if (o.bearer) h.Authorization = `Bearer ${o.bearer}`;
  if (o.jarro?.mapa.size) h.Cookie = o.jarro.cabecalho();
  const r = await fetch(
    (/^\/(admin|saude|sequencias|favoritos|publicacoes|suporte|praticas|perfis|anotacoes)/.test(rota) ? RAIZ : API) + rota,
    {
      method: corpo === undefined ? 'GET' : 'POST',
      headers: h,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    },
  );
  o.jarro?.guardar(r);
  return { status: r.status, corpo: (await r.json().catch(() => null)) as Corpo, r };
}

async function textoDoEmail(para: string, assunto?: string): Promise<string | null> {
  const consulta = assunto ? `to:"${para}" subject:"${assunto}"` : `to:"${para}"`;
  for (let i = 0; i < 30; i++) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(consulta)}`);
    const lista = (await r.json()) as { messages?: { ID: string }[] };
    const id = lista.messages?.[0]?.ID;
    if (id) {
      const m = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { Text: string; HTML: string };
      return `${m.Text}\n${m.HTML}`;
    }
    await new Promise((ok) => setTimeout(ok, 300));
  }
  return null;
}

const codigoDoEmail = async (para: string, assunto = 'código') => (await textoDoEmail(para, assunto))?.match(/\b(\d{8})\b/)?.[1] ?? '';
const cadastro = (email: string, nome = 'Conta Teste', s = senha) => ({ nome, email, senha: s, maiorDeIdade: true, aceite: true });

/** Conta confirmada, sem sessão aberta. IP próprio, para não gastar o limite dos outros testes. */
async function contaConfirmada(): Promise<string> {
  const e = emailNovo('conf');
  const jarro = new Jarro();
  const ip = ipAleatorio();
  await chamar('/cadastro', cadastro(e), { jarro, ip });
  await chamar('/verificar', { email: e, codigo: await codigoDoEmail(e), senha }, { jarro, ip });
  await chamar('/sair', {}, { jarro, ip });
  return e;
}

describe('porta de entrada', () => {
  it('toda resposta leva um número de pedido próprio, para achar no log', async () => {
    const [a, b] = await Promise.all([chamar('/sessao'), chamar('/sessao')]);
    assert.match(a.r.headers.get('X-Pedido-Id') ?? '', /^[0-9a-f-]{36}$/);
    assert.notEqual(a.r.headers.get('X-Pedido-Id'), b.r.headers.get('X-Pedido-Id'));
  });

  it('recusa navegador de outra origem', async () => {
    assert.equal((await chamar('/entrar', { email: 'a@example.com', senha }, { origem: 'https://malicioso.example' })).status, 403);
  });

  it('sem Origin é o modo nativo: cookies são ignorados', async () => {
    const jarro = new Jarro();
    jarro.mapa.set('mlv_at', 'qualquer');
    const r = await chamar('/sessao', undefined, { origem: null, jarro });
    assert.equal(r.status, 200);
    assert.equal(r.corpo?.logado, false);
  });

  it('renovar por token só existe no nativo', async () => {
    assert.equal((await chamar('/renovar', { renovacao: 'x' })).status, 403);
  });

  it('dados inválidos voltam com a mensagem de cada campo', async () => {
    const r = await chamar('/cadastro', { nome: 'Ana', email: 'sem-arroba', senha: '123', maiorDeIdade: false, aceite: true });
    assert.equal(r.status, 400);
    assert.equal(r.corpo?.erro, 'dados_invalidos');
    const campos = r.corpo?.campos as Record<string, string>;
    assert.deepEqual(Object.keys(campos).sort(), ['email', 'maiorDeIdade', 'senha']);
  });

  it('corpo acima de 8 KB é recusado com 413, com ou sem Content-Length', async () => {
    const enorme = JSON.stringify({ ...cadastro('a@example.com'), nome: 'x'.repeat(20_000) });
    const comTamanho = await fetch(API + '/cadastro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CABECALHO_IP]: IP_TESTE },
      body: enorme,
    });
    assert.equal(comTamanho.status, 413);
    const pedacos = new ReadableStream({
      start(c) {
        for (let i = 0; i < 20; i++) c.enqueue(new TextEncoder().encode(' '.repeat(1024)));
        c.enqueue(new TextEncoder().encode('{}'));
        c.close();
      },
    });
    const semTamanho = await fetch(API + '/cadastro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CABECALHO_IP]: IP_TESTE },
      body: pedacos,
      duplex: 'half',
    } as RequestInit);
    assert.equal(semTamanho.status, 413);
  });
});

describe('cadastro e confirmação na web', () => {
  const email = emailNovo('teste');
  const jarro = new Jarro();

  it('senha vazada é recusada', async () => {
    const r = await chamar('/cadastro', cadastro(email, 'Ana', 'password123'));
    assert.equal(r.corpo?.erro, 'senha_vazada');
  });

  it('cadastro sem Origin (app nativo) funciona', async () => {
    assert.equal((await chamar('/cadastro', cadastro(email, 'Ana Teste'), { origem: null })).status, 200);
  });

  it('e-mail repetido recebe a mesma resposta (sem enumeração)', async () => {
    const r = await chamar('/cadastro', cadastro(email, 'Outra', `X-${crypto.randomUUID()}`));
    assert.equal(r.status, 200);
    assert.equal(r.corpo?.ok, true);
  });

  it('conta não confirmada com senha errada: mesma mensagem genérica', async () => {
    assert.equal((await chamar('/entrar', { email, senha: 'errada-123' })).corpo?.erro, 'credenciais');
  });

  it('login antes de confirmar pede o código', async () => {
    assert.equal((await chamar('/entrar', { email, senha })).corpo?.erro, 'email_nao_confirmado');
  });

  it('código errado é recusado', async () => {
    assert.equal((await chamar('/verificar', { email, codigo: '00000000', senha })).corpo?.erro, 'codigo_invalido');
  });

  it('código certo entra, traz o perfil e grava cookies seguros sem token no corpo', async () => {
    const codigo = await codigoDoEmail(email);
    assert.match(codigo, /^\d{8}$/);
    const r = await chamar('/verificar', { email, codigo, senha, nome: 'Ana Teste' }, { jarro });
    assert.equal(r.status, 200);
    assert.equal((r.corpo?.perfil as { nome?: string })?.nome, 'Ana Teste');
    const sc = r.r.headers.getSetCookie().join(' | ');
    assert.match(sc, /HttpOnly/i);
    assert.match(sc, /Secure/i);
    assert.match(sc, /SameSite=Lax/i);
    assert.match(sc, /Path=\/;/);
    assert.doesNotMatch(JSON.stringify(r.corpo), /token|acesso|renovacao/);
  });

  it('sessão lida pelo cookie; sem cookie não há sessão', async () => {
    const s = await chamar('/sessao', undefined, { jarro });
    assert.equal(s.corpo?.logado, true);
    assert.equal(s.corpo?.email, email);
    assert.equal((await chamar('/sessao')).corpo?.logado, false);
  });

  it('só com o cookie de renovação, a sessão renova e gira o token', async () => {
    const rt = jarro.mapa.get('mlv_rt');
    jarro.mapa.delete('mlv_at');
    const r = await chamar('/sessao', undefined, { jarro });
    assert.equal(r.corpo?.logado, true);
    assert.ok(jarro.mapa.has('mlv_at'));
    assert.notEqual(jarro.mapa.get('mlv_rt'), rt);
  });

  it('sair apaga os cookies e revoga o token de renovação', async () => {
    const rt = jarro.mapa.get('mlv_rt')!;
    const r = await chamar('/sair', {}, { jarro });
    assert.equal(r.status, 200);
    assert.equal(jarro.mapa.size, 0);
    const velho = new Jarro();
    velho.mapa.set('mlv_rt', rt);
    assert.equal((await chamar('/sessao', undefined, { jarro: velho })).corpo?.logado, false);
  });

  it('login com senha: errada e e-mail inexistente dão a mesma mensagem; certa entra', async () => {
    assert.equal((await chamar('/entrar', { email, senha: 'errada-123' })).corpo?.erro, 'credenciais');
    assert.equal((await chamar('/entrar', { email: 'ninguem-' + email, senha: 'errada-123' })).corpo?.erro, 'credenciais');
    const j = new Jarro();
    const r = await chamar('/entrar', { email, senha }, { jarro: j });
    assert.equal(r.status, 200);
    assert.equal(r.corpo?.logado, true);
    await chamar('/sair', {}, { jarro: j });
  });
});

describe('app nativo (token no corpo)', () => {
  let email = '';
  let acesso = '';
  let renovacao = '';

  it('login devolve os tokens no corpo e nenhum cookie', async () => {
    email = await contaConfirmada();
    const r = await chamar('/entrar', { email, senha }, { origem: null });
    assert.equal(r.status, 200);
    assert.equal(r.r.headers.getSetCookie().length, 0);
    const s = r.corpo?.sessao as { acesso: string; renovacao: string; expiraEm: number };
    assert.ok(s.acesso && s.renovacao && s.expiraEm > 0);
    ({ acesso, renovacao } = s);
  });

  it('sessão pelo cabeçalho Authorization', async () => {
    const r = await chamar('/sessao', undefined, { origem: null, bearer: acesso });
    assert.equal(r.corpo?.logado, true);
    assert.equal(r.corpo?.email, email);
  });

  it('token de acesso inválido recebe 401, para o app renovar', async () => {
    const r = await chamar('/sessao', undefined, { origem: null, bearer: 'invalido' });
    assert.equal(r.status, 401);
    assert.equal(r.corpo?.erro, 'nao_autenticado');
  });

  it('renovar troca o token de renovação por outro', async () => {
    const r = await chamar('/renovar', { renovacao }, { origem: null });
    assert.equal(r.status, 200);
    const s = r.corpo?.sessao as { acesso: string; renovacao: string };
    assert.notEqual(s.renovacao, renovacao);
    ({ acesso, renovacao } = s);
  });

  it('sair revoga: o token de renovação não volta a valer', async () => {
    assert.equal((await chamar('/sair', {}, { origem: null, bearer: acesso })).status, 200);
    assert.equal((await chamar('/renovar', { renovacao }, { origem: null })).status, 401);
  });
});

describe('cadastro antecipado por terceiro', () => {
  it('quem confirma o código define a senha e o nome', async () => {
    const alvo = emailNovo('vitima');
    const senhaAtacante = `Ataque-${crypto.randomUUID()}`;
    const senhaVitima = `Vitima-${crypto.randomUUID()}`;
    await chamar('/cadastro', cadastro(alvo, 'Atacante', senhaAtacante), { origem: null });
    await chamar('/cadastro', cadastro(alvo, 'Vítima', senhaVitima));
    const jarro = new Jarro();
    const r = await chamar('/verificar', { email: alvo, codigo: await codigoDoEmail(alvo), senha: senhaVitima, nome: 'Vítima' }, { jarro });
    assert.equal(r.status, 200);
    assert.equal((r.corpo?.perfil as { nome?: string })?.nome, 'Vítima');
    assert.equal((await chamar('/sessao', undefined, { jarro })).corpo?.logado, true, 'a sessão de quem confirmou continua');
    await chamar('/sair', {}, { jarro });
    assert.equal((await chamar('/entrar', { email: alvo, senha: senhaAtacante })).corpo?.erro, 'credenciais');
    const j = new Jarro();
    assert.equal((await chamar('/entrar', { email: alvo, senha: senhaVitima }, { jarro: j })).status, 200);
    await chamar('/sair', {}, { jarro: j });
  });
});

describe('limite de tentativas', () => {
  it('por e-mail e rede: a sexta tentativa recebe 429, mesmo com a senha certa; de outro IP, a dona entra', async () => {
    const presa = await contaConfirmada();
    for (let i = 0; i < 5; i++) await chamar('/entrar', { email: presa, senha: `errada-${i}` });
    const sexta = await chamar('/entrar', { email: presa, senha });
    assert.equal(sexta.status, 429);
    assert.equal(sexta.corpo?.erro, 'muitas_tentativas');
    assert.equal((await chamar('/entrar', { email: presa, senha }, { ip: ipAleatorio() })).status, 200);
  });

  it('e-mail inexistente recebe o mesmo 429 (sem enumeração)', async () => {
    const inexistente = emailNovo('ninguem');
    for (let i = 0; i < 5; i++) await chamar('/entrar', { email: inexistente, senha: 'errada-123' });
    assert.equal((await chamar('/entrar', { email: inexistente, senha: 'errada-123' })).status, 429);
  });

  it('depois de 5 códigos errados, nem o código certo passa', async () => {
    const preso = emailNovo('codigo');
    await chamar('/cadastro', cadastro(preso, 'Código'));
    for (let i = 0; i < 5; i++) await chamar('/verificar', { email: preso, codigo: `0000000${i}`, senha });
    assert.equal((await chamar('/verificar', { email: preso, codigo: await codigoDoEmail(preso), senha })).status, 429);
  });

  it('login certo zera a contagem do e-mail', async () => {
    const zerada = await contaConfirmada();
    const j = new Jarro();
    for (let i = 0; i < 4; i++) await chamar('/entrar', { email: zerada, senha: 'errada-123' });
    await chamar('/entrar', { email: zerada, senha }, { jarro: j });
    await chamar('/sair', {}, { jarro: j });
    for (let i = 0; i < 4; i++) await chamar('/entrar', { email: zerada, senha: 'errada-123' });
    assert.equal((await chamar('/entrar', { email: zerada, senha }, { jarro: j })).status, 200);
    await chamar('/sair', {}, { jarro: j });
  });

  it('por IP: o 61º pedido recebe 429, e outro IP segue normal', async () => {
    const cheio = ipAleatorio();
    let ultimo = 0;
    for (let i = 0; i < 61; i++) ultimo = (await chamar('/cadastro', { email: 'x' }, { ip: cheio, origem: null })).status;
    assert.equal(ultimo, 429);
    assert.equal((await chamar('/cadastro', { email: 'x' }, { origem: null })).status, 400);
  });
});

describe('idiomas', () => {
  for (const [idioma, assunto, corpo] of [
    ['en', 'Your Maluvya code', /code/i],
    ['es', 'Tu código de Maluvya', /código/i],
  ] as const) {
    it(`${idioma}: o e-mail do cadastro e a mensagem de erro saem no idioma da pessoa`, async () => {
      const e = emailNovo('idioma');
      const o = { ip: ipAleatorio(), idioma, jarro: new Jarro() };
      await chamar('/cadastro', { ...cadastro(e), idioma }, o);
      const texto = (await textoDoEmail(e, assunto)) ?? '';
      assert.match(texto, corpo);
      assert.doesNotMatch(texto, /seu|você|https?:|\{\{/i);
      const curta = await chamar('/cadastro', { ...cadastro(emailNovo('curta')), senha: 'x', idioma }, o);
      const emPortugues = await chamar('/cadastro', { ...cadastro(emailNovo('curta')), senha: 'x' }, { ...o, idioma: 'pt-BR' });
      assert.equal(curta.status, 400);
      assert.notDeepEqual(curta.corpo, emPortugues.corpo);
    });
  }
});

describe('e-mails do Auth', () => {
  // Pedidos direto ao Auth com a chave pública e um redirect de esquema próprio, como faria um atacante.
  for (const [rota, assunto, nome] of [
    ['/recover', 'redefinir a senha', 'recuperação'],
    ['/otp', 'código de acesso', 'acesso por e-mail'],
  ] as const) {
    it(`e-mail de ${nome}: só código, sem link`, async () => {
      const alvo = await contaConfirmada();
      await fetch(`${AUTH}${rota}?redirect_to=${encodeURIComponent('maluvya://')}`, {
        method: 'POST',
        headers: { apikey: CHAVE, 'Content-Type': 'application/json' },
        body: JSON.stringify(rota === '/otp' ? { email: alvo, create_user: false } : { email: alvo }),
      });
      const texto = (await textoDoEmail(alvo, assunto)) ?? '';
      assert.match(texto, /\b\d{8}\b/);
      assert.doesNotMatch(texto, /https?:|maluvya:|token=|href=/i);
    });
  }
});

type SaidaComando = { codigo: number | null; saida: string };
const papelPorLinhaDeComando = (...args: string[]) => comando('src/principal/papel.ts', ...args);

/** Roda um comando do servidor como processo, contra o banco local. */
function comando(arquivo: string, ...args: string[]): Promise<SaidaComando> {
  return new Promise((ok) => {
    const p = spawn(process.execPath, [arquivo, ...args], {
      env: { ...process.env, MALUVYA_DB_URL: BANCO },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let saida = '';
    p.stdout?.on('data', (b: Buffer) => (saida += b.toString()));
    p.stderr?.on('data', (b: Buffer) => (saida += b.toString()));
    p.on('exit', (codigo) => ok({ codigo, saida: saida.trim() }));
  });
}

async function entrarNaWeb(email: string): Promise<Jarro> {
  const jarro = new Jarro();
  const r = await chamar('/entrar', { email, senha }, { jarro, ip: ipAleatorio() });
  assert.equal(r.status, 200);
  return jarro;
}

/**
 * Código de 6 números do aplicativo autenticador (TOTP, RFC 6238). Cada um serve uma vez só, e o Auth
 * aceita o anterior (-1), o de agora (0) e o seguinte (1): usar nessa ordem evita esperar 30 s.
 */
function codigoDoApp(segredo: string, passos: -1 | 0 | 1): string {
  const bits = [...segredo.replace(/=+$/, '')]
    .map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'))
    .join('');
  const chave = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const passo = Buffer.alloc(8);
  passo.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + passos));
  const h = createHmac('sha1', chave).update(passo).digest();
  return String((h.readUInt32BE(h[19]! & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** O Auth espera 60 s entre dois e-mails para a mesma conta; os testes não. */
async function semEsperaDeEnvio(email: string): Promise<void> {
  const sql = postgres(BANCO);
  await sql`update auth.users set recovery_sent_at = now() - interval '2 minutes' where email = ${email}`;
  await sql.end();
}

/** Ativa as duas etapas numa sessão e devolve o segredo. */
async function ativarDuasEtapas(jarro: Jarro): Promise<string> {
  const ip = ipAleatorio();
  const { email } = (await chamar('/sessao', undefined, { jarro })).corpo as { email: string };
  assert.deepEqual(Object.keys((await chamar('/duas-etapas/iniciar', { senha }, { jarro, ip })).corpo?.campos ?? {}), ['codigoEmail']);
  assert.equal((await chamar('/duas-etapas/codigo', { senha }, { jarro, ip })).status, 200);
  const codigoEmail = await codigoDoEmail(email, 'código de acesso');
  const { status, corpo } = await chamar('/duas-etapas/iniciar', { senha, codigoEmail }, { jarro, ip });
  assert.equal(status, 200, JSON.stringify(corpo));
  const { fatorId, segredo } = corpo as { fatorId: string; segredo: string };
  const r = await chamar('/duas-etapas/confirmar', { fatorId, codigo: codigoDoApp(segredo, -1) }, { jarro, ip });
  assert.deepEqual([r.status, r.corpo?.duasEtapas], [200, 'confirmado'], JSON.stringify(r.corpo));
  return segredo;
}

describe('verificação em duas etapas', () => {
  it('admin só com a senha não administra; com o código, sim, e a senha sozinha não troca nem exclui nada', async () => {
    const email = await contaConfirmada();
    await papelPorLinhaDeComando(email, 'admin');
    const primeiro = await entrarNaWeb(email);
    assert.deepEqual((await chamar('/admin/resumo', undefined, { jarro: primeiro })).corpo, { erro: 'segundo_fator' });
    const segredo = await ativarDuasEtapas(primeiro);
    assert.equal((await chamar('/admin/resumo', undefined, { jarro: primeiro })).status, 200);

    const outro = await entrarNaWeb(email);
    assert.equal((await chamar('/sessao', undefined, { jarro: outro })).corpo?.duasEtapas, 'pendente');
    assert.equal((await chamar('/admin/resumo', undefined, { jarro: outro })).status, 403);
    const o = { jarro: outro, ip: ipAleatorio() };
    const nova = `Outra-${crypto.randomUUID()}`;
    const campos = async (rota: string, corpo: unknown) => Object.keys(((await chamar(rota, corpo, o)).corpo?.campos ?? {}) as object);
    assert.deepEqual(await campos('/excluir', { senha }), ['codigoFator']);
    assert.deepEqual(await campos('/senha', { senhaAtual: senha, senhaNova: nova }), ['codigoFator']);
    assert.deepEqual(await campos('/duas-etapas/confirmar', { codigo: '000000' }), ['codigo']);
    const usado = codigoDoApp(segredo, 0);
    const troca = await chamar('/senha', { senhaAtual: senha, senhaNova: nova, codigoFator: usado }, o);
    assert.deepEqual([troca.status, troca.corpo?.duasEtapas], [200, 'confirmado'], JSON.stringify(troca.corpo));

    // Quem tem só o e-mail da pessoa não passa por cima das duas etapas.
    const ip = ipAleatorio();
    const pedirRecuperacao = async () => {
      await semEsperaDeEnvio(email);
      await chamar('/recuperar', { email }, { ip });
      return codigoDoEmail(email, 'redefinir a senha');
    };
    const r = await chamar('/redefinir', { email, codigo: await pedirRecuperacao(), senha }, { ip });
    assert.deepEqual([r.status, Object.keys((r.corpo?.campos ?? {}) as object)], [400, ['codigoFator']], JSON.stringify(r.corpo));
    // Nem pela confirmação de cadastro, onde o Auth aceitaria o mesmo código.
    const v = await chamar('/verificar', { email, codigo: await pedirRecuperacao(), senha }, { ip });
    assert.deepEqual([v.status, v.corpo], [400, { erro: 'codigo_invalido' }]);
    const repetido = await chamar('/excluir', { senha: nova, codigoFator: usado }, o);
    assert.match((repetido.corpo?.campos as { codigoFator?: string })?.codigoFator ?? '', /já foi usado/);

    assert.deepEqual((await chamar('/duas-etapas/desativar', { senha: nova, codigoFator: codigoDoApp(segredo, 1) }, o)).corpo, {
      ok: true,
    });
    assert.equal((await chamar('/admin/resumo', undefined, o)).status, 403, 'sem autenticador, o token antigo não administra');
  });

  it('perdeu o aplicativo: a linha de comando remove e derruba as sessões', async () => {
    const email = await contaConfirmada();
    const jarro = await entrarNaWeb(email);
    await ativarDuasEtapas(jarro);
    const r = await comando('src/principal/duas-etapas.ts', email);
    assert.equal(r.codigo, 0, r.saida);
    assert.equal((await chamar('/sessao', undefined, { jarro })).corpo?.logado, false);
    assert.equal((await chamar('/sessao', undefined, { jarro: await entrarNaWeb(email) })).corpo?.duasEtapas, 'nenhum');
  });
});

describe('Data API do Supabase', () => {
  it('fechada: nem com sessão válida dá para ler ou gravar por fora da API', async () => {
    const email = await contaConfirmada();
    const token = (await entrarNaWeb(email)).mapa.get('mlv_at');
    const h = { apikey: CHAVE, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    for (const [rota, corpo] of [
      ['/rest/v1/chamados?select=status', undefined],
      ['/rest/v1/sequencias', '{}'],
      ['/graphql/v1', '{"query":"{ __typename }"}'],
    ] as const) {
      const r = await fetch(SUPABASE + rota, { method: corpo ? 'POST' : 'GET', headers: h, body: corpo });
      const texto = await r.text();
      assert.ok(r.status === 403 || r.status === 404, `${rota}: ${r.status} ${texto}`);
    }
  });
});

describe('papéis', () => {
  it('conta nova é aluno e não entra na administração', async () => {
    const jarro = await entrarNaWeb(await contaConfirmada());
    const s = await chamar('/sessao', undefined, { jarro });
    assert.equal((s.corpo?.perfil as { papel?: string } | undefined)?.papel, 'aluno');
    assert.deepEqual((await chamar('/admin/usuarios', undefined, { jarro })).status, 403);
  });

  it('sem sessão, a administração responde 401', async () => {
    assert.equal((await chamar('/admin/usuarios')).status, 401);
    assert.equal((await chamar('/admin/usuarios/papel', { usuarioId: crypto.randomUUID(), papel: 'admin' })).status, 401);
  });

  it('a linha de comando cria o admin e derruba as sessões antigas dele', async () => {
    const email = await contaConfirmada();
    const antiga = await entrarNaWeb(email);

    const r = await papelPorLinhaDeComando(email.toUpperCase(), 'admin');
    assert.equal(r.codigo, 0, r.saida);
    assert.equal(r.saida, `${email}: aluno -> admin (sessões encerradas; a pessoa entra de novo)`);
    assert.equal((await chamar('/sessao', undefined, { jarro: antiga })).corpo?.logado, false);

    const jarro = await entrarNaWeb(email);
    const s = await chamar('/sessao', undefined, { jarro });
    assert.equal((s.corpo?.perfil as { papel?: string } | undefined)?.papel, 'admin');
  });

  it('a linha de comando recusa e-mail sem conta e papel desconhecido', async () => {
    const ninguem = emailNovo('ninguem');
    assert.deepEqual(await papelPorLinhaDeComando(ninguem, 'admin'), { codigo: 1, saida: `nenhuma conta com o e-mail ${ninguem}` });
    assert.equal((await papelPorLinhaDeComando(ninguem, 'root')).codigo, 1);
  });

  it('o admin acha um aluno, promove a professor e não mexe no próprio papel', async () => {
    const adm = await contaConfirmada();
    assert.equal((await papelPorLinhaDeComando(adm, 'admin')).codigo, 0);
    const jarroAdm = await entrarNaWeb(adm);
    await ativarDuasEtapas(jarroAdm);

    const aluno = await contaConfirmada();
    const jarroAluno = await entrarNaWeb(aluno);

    const resumo = await chamar('/admin/resumo', undefined, { jarro: jarroAdm });
    assert.equal(resumo.status, 200);
    assert.ok((resumo.corpo?.admin as number) >= 1 && (resumo.corpo?.total as number) >= 2, JSON.stringify(resumo.corpo));
    assert.equal((await chamar('/admin/resumo', undefined, { jarro: jarroAluno })).status, 403);

    const lista = await chamar(`/admin/usuarios?busca=${encodeURIComponent(aluno)}`, undefined, { jarro: jarroAdm });
    assert.equal(lista.status, 200);
    const usuarios = lista.corpo?.usuarios as { id: string; email: string; papel: string }[];
    assert.equal(usuarios.length, 1);
    assert.deepEqual(
      { email: usuarios[0]?.email, papel: usuarios[0]?.papel, confirmado: (usuarios[0] as { confirmado?: boolean })?.confirmado },
      { email: aluno, papel: 'aluno', confirmado: true },
    );

    const troca = await chamar('/admin/usuarios/papel', { usuarioId: usuarios[0]?.id, papel: 'professor' }, { jarro: jarroAdm });
    assert.deepEqual(troca.corpo, { usuarioId: usuarios[0]?.id, papel: 'professor', anterior: 'aluno' });
    assert.equal((await chamar('/sessao', undefined, { jarro: jarroAluno })).corpo?.logado, false, 'a sessão do promovido cai');

    const professor = await entrarNaWeb(aluno);
    assert.equal(((await chamar('/sessao', undefined, { jarro: professor })).corpo?.perfil as { papel?: string }).papel, 'professor');
    assert.equal((await chamar('/admin/usuarios', undefined, { jarro: professor })).status, 403, 'professor não administra');

    const minha = await chamar(`/admin/usuarios?busca=${encodeURIComponent(adm)}`, undefined, { jarro: jarroAdm });
    const meuId = (minha.corpo?.usuarios as { id: string }[])[0]?.id;
    const propria = await chamar('/admin/usuarios/papel', { usuarioId: meuId, papel: 'aluno' }, { jarro: jarroAdm });
    assert.deepEqual({ status: propria.status, corpo: propria.corpo }, { status: 400, corpo: { erro: 'proprio_papel' } });
  });
});

describe('recuperação de senha', () => {
  it('com o código, troca a senha, entra, derruba as outras sessões e destrava o login', async () => {
    const email = await contaConfirmada();
    const antiga = await entrarNaWeb(email);
    const ip = ipAleatorio();
    for (let i = 0; i < 5; i++) await chamar('/entrar', { email, senha: 'errada-123' }, { ip });
    assert.equal((await chamar('/recuperar', { email }, { ip })).status, 200);
    const codigo = await codigoDoEmail(email, 'redefinir a senha');
    const nova = `Nova-${crypto.randomUUID()}`;
    assert.equal(
      (await chamar('/redefinir', { email, codigo: codigo === '00000000' ? '00000001' : '00000000', senha: nova }, { ip })).corpo?.erro,
      'codigo_invalido',
    );
    const jarro = new Jarro();
    const r = await chamar('/redefinir', { email, codigo, senha: nova }, { ip, jarro });
    assert.deepEqual([r.status, r.corpo?.logado], [200, true], JSON.stringify(r.corpo));
    assert.equal((await chamar('/sessao', undefined, { jarro })).corpo?.logado, true);
    assert.equal((await chamar('/sessao', undefined, { jarro: antiga })).corpo?.logado, false);
    assert.equal((await chamar('/entrar', { email, senha }, { ip })).corpo?.erro, 'credenciais');
    assert.equal((await chamar('/entrar', { email, senha: nova }, { ip })).status, 200);
    assert.equal(
      (await chamar('/redefinir', { email, codigo, senha: nova }, { ip })).corpo?.erro,
      'codigo_invalido',
      'o código só vale uma vez',
    );
  });

  it('e-mail sem conta recebe a mesma resposta', async () => {
    const r = await chamar('/recuperar', { email: emailNovo('ninguem') }, { ip: ipAleatorio() });
    assert.deepEqual([r.status, r.corpo], [200, { ok: true }]);
  });
});

describe('conta de quem está logado', () => {
  it('troca a senha com a atual: sessão nova vale, as outras caem, a pessoa é avisada', async () => {
    const email = await contaConfirmada();
    const outra = await entrarNaWeb(email);
    const jarro = await entrarNaWeb(email);
    const ip = ipAleatorio();
    const nova = `Nova-${crypto.randomUUID()}`;
    const errada = await chamar('/senha', { senhaAtual: 'errada-123', senhaNova: nova }, { jarro, ip });
    assert.deepEqual(errada.corpo, { erro: 'credenciais', campos: { senhaAtual: 'Senha incorreta.' } });
    const igual = await chamar('/senha', { senhaAtual: senha, senhaNova: senha }, { jarro, ip });
    assert.ok((igual.corpo?.campos as Record<string, string>)?.senhaNova, JSON.stringify(igual.corpo));
    const r = await chamar('/senha', { senhaAtual: senha, senhaNova: nova }, { jarro, ip });
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.equal((await chamar('/sessao', undefined, { jarro })).corpo?.logado, true);
    assert.equal((await chamar('/sessao', undefined, { jarro: outra })).corpo?.logado, false);
    assert.equal((await chamar('/entrar', { email, senha: nova }, { ip })).status, 200);
    const avisoTexto = (await textoDoEmail(email, 'foi trocada')) ?? '';
    assert.match(avisoTexto, /senha/);
    assert.doesNotMatch(avisoTexto, /https?:|href=/i);
  });

  it('troca o e-mail com um código de cada endereço; um errado pode ser corrigido', async () => {
    const email = await contaConfirmada();
    const novoEmail = emailNovo('novo');
    const jarro = await entrarNaWeb(email);
    const ip = ipAleatorio();
    assert.equal((await chamar('/email', { novoEmail, senha }, { jarro, ip })).status, 200);
    const codigoAtual = await codigoDoEmail(email, 'trocar o e-mail');
    const codigoNovo = await codigoDoEmail(novoEmail, 'trocar o e-mail');
    const trocado = codigoNovo === '00000000' ? '00000001' : '00000000';
    const meio = await chamar('/email/confirmar', { novoEmail, codigoAtual, codigoNovo: trocado }, { jarro, ip });
    assert.equal(meio.corpo?.erro, 'codigo_invalido');
    const r = await chamar('/email/confirmar', { novoEmail, codigoAtual, codigoNovo }, { jarro, ip });
    assert.deepEqual([r.status, r.corpo?.email], [200, novoEmail], JSON.stringify(r.corpo));
    assert.equal((await chamar('/sessao', undefined, { jarro })).corpo?.email, novoEmail);
    assert.equal((await chamar('/entrar', { email, senha }, { ip })).corpo?.erro, 'credenciais');
    assert.equal((await chamar('/entrar', { email: novoEmail, senha }, { ip })).status, 200);
    assert.match((await textoDoEmail(email, 'foi trocado')) ?? '', /não usa mais este endereço/);
  });

  it('pedir o e-mail de outra conta não revela que ela existe: mesma resposta e mesmo e-mail', async () => {
    const [email, ocupado] = [await contaConfirmada(), await contaConfirmada()];
    const jarro = await entrarNaWeb(email);
    const r = await chamar('/email', { novoEmail: ocupado, senha }, { jarro, ip: ipAleatorio() });
    assert.deepEqual([r.status, r.corpo], [200, { ok: true }]);
    assert.match(await codigoDoEmail(email, 'trocar o e-mail'), /^\d{8}$/);
  });

  it('nome, aceite e cópia dos dados', async () => {
    const email = await contaConfirmada();
    const jarro = await entrarNaWeb(email);
    assert.equal(((await chamar('/perfil', { nome: 'Nome Novo' }, { jarro })).corpo?.perfil as { nome: string }).nome, 'Nome Novo');
    const aceite = await chamar('/aceite', { aceite: true }, { jarro });
    assert.deepEqual([aceite.status, aceite.corpo?.aceitePendente], [200, false]);
    const d = await chamar('/dados', undefined, { jarro });
    assert.equal(d.status, 200);
    assert.match(JSON.stringify(d.corpo), new RegExp(`${email}.*Nome Novo`));
  });

  it('excluir pede a senha, apaga tudo e libera o e-mail', async () => {
    const email = await contaConfirmada();
    const { sessao: s } = (await chamar('/entrar', { email, senha }, { origem: null, ip: ipAleatorio() })).corpo as {
      sessao: { acesso: string; renovacao: string };
    };
    const o = { origem: null, bearer: s.acesso, ip: ipAleatorio() };
    assert.equal((await chamar('/excluir', { senha: 'errada-123' }, o)).status, 401);
    assert.deepEqual((await chamar('/excluir', { senha }, o)).corpo, { ok: true });
    assert.equal((await chamar('/sessao', undefined, o)).status, 401);
    assert.equal((await chamar('/renovar', { renovacao: s.renovacao }, o)).status, 401);
    assert.equal((await chamar('/entrar', { email, senha }, { ip: ipAleatorio() })).corpo?.erro, 'credenciais');
  });
});

describe('saúde', () => {
  it('/saude responde sem sessão', async () => {
    assert.deepEqual((await chamar('/saude', undefined, { origem: null })).corpo, { ok: true });
  });
});

describe('sequências', () => {
  const dados = (id: string, nome: string) => ({
    id,
    nome,
    itens: [
      { pose: 'gato', duracao: 30 },
      { pose: 'arco', duracao: null },
    ],
    descanso: 10,
  });

  it('cria, repete sem duplicar, altera, lista, exporta e exclui; ninguém mexe na dos outros', async () => {
    const [ana, bia] = [await entrarNaWeb(await contaConfirmada()), await entrarNaWeb(await contaConfirmada())];
    const id = crypto.randomUUID();
    assert.equal((await chamar('/sequencias/salvar', dados(id, 'Pernas'), { jarro: ana })).status, 200);
    assert.equal((await chamar('/sequencias/salvar', dados(id, 'Pernas e quadril'), { jarro: ana })).status, 200);
    const lista = async (jarro: Jarro) =>
      (await chamar('/sequencias', undefined, { jarro })).corpo?.sequencias as { nome: string; itens: unknown }[];
    assert.deepEqual(
      (await lista(ana)).map((s) => [s.nome, s.itens]),
      [['Pernas e quadril', dados(id, '').itens]],
    );
    assert.match(JSON.stringify((await chamar('/dados', undefined, { jarro: ana })).corpo), /Pernas e quadril/);

    assert.deepEqual(await lista(bia), []);
    assert.equal((await chamar('/sequencias/salvar', dados(id, 'Invadida'), { jarro: bia })).status, 400);
    assert.equal((await chamar('/sequencias/excluir', { id }, { jarro: bia })).status, 200);
    assert.equal((await lista(ana))[0]?.nome, 'Pernas e quadril');

    assert.equal((await chamar('/sequencias/excluir', { id }, { jarro: ana })).status, 200);
    assert.deepEqual(await lista(ana), []);
  });

  it('sem sessão: 401', async () => {
    assert.equal((await chamar('/sequencias', undefined, { jarro: new Jarro() })).status, 401);
  });
});

describe('favoritos', () => {
  it('marca, repete sem duplicar, exporta e desmarca; cada um vê só os seus', async () => {
    const [ana, bia] = [await entrarNaWeb(await contaConfirmada()), await entrarNaWeb(await contaConfirmada())];
    const salvar = async (favorito: boolean, id = 'gato', tipo = 'postura') =>
      (await chamar('/favoritos/salvar', { tipo, id, favorito }, { jarro: ana })).status;
    const lista = async (jarro: Jarro) => (await chamar('/favoritos', undefined, { jarro })).corpo?.favoritos;
    assert.deepEqual([await salvar(true), await salvar(true)], [200, 200]);
    assert.deepEqual(await lista(ana), { posturas: ['gato'], prontas: [] });
    assert.deepEqual(await lista(bia), { posturas: [], prontas: [] });
    assert.match(JSON.stringify((await chamar('/dados', undefined, { jarro: ana })).corpo), /"postura":"gato"/);
    assert.equal(await salvar(true, crypto.randomUUID(), 'pronta'), 404);
    assert.equal(await salvar(false), 200);
    assert.deepEqual(await lista(ana), { posturas: [], prontas: [] });
  });
});

/** Conta já com o papel, com sessão aberta. */
async function entrarComo(papel: 'professor' | 'admin'): Promise<Jarro> {
  const email = await contaConfirmada();
  assert.equal((await papelPorLinhaDeComando(email, papel)).codigo, 0);
  const jarro = await entrarNaWeb(email);
  if (papel === 'admin') await ativarDuasEtapas(jarro);
  return jarro;
}

describe('sequências prontas', () => {
  it('professor envia, admin rejeita com mensagem, professor ajusta, admin aprova e todos veem', async () => {
    const [aluno, prof, adm] = await Promise.all([entrarNaWeb(await contaConfirmada()), entrarComo('professor'), entrarComo('admin')]);
    const id = crypto.randomUUID();
    const dados = (nome: string) => ({
      id,
      nome,
      descricao: 'Para soltar as costas sentado.',
      itens: [{ pose: 'gato', duracao: 30 }],
      descanso: null,
    });
    type P = { id: string; nome: string; status: string; versao: number; mensagem: string | null; noAr: boolean };
    const noAr = async () =>
      ((await chamar('/publicacoes', undefined, { jarro: aluno })).corpo?.prontas as P[]).find((p) => p.id === id)?.nome;
    const minha = async () =>
      ((await chamar('/publicacoes/minhas', undefined, { jarro: prof })).corpo?.publicacoes as P[]).find((p) => p.id === id)!;

    assert.equal((await chamar('/publicacoes/enviar', dados('Do aluno'), { jarro: aluno })).status, 403);
    assert.equal((await chamar('/publicacoes/enviar', dados('Cadeira'), { jarro: prof })).status, 200);
    assert.equal(await noAr(), undefined, 'espera a aprovação');
    const { versao } = await minha();
    assert.equal((await chamar('/admin/publicacoes/decidir', { id, versao, aprovar: true }, { jarro: prof })).status, 403);

    assert.equal(
      (await chamar('/admin/publicacoes/decidir', { id, versao, aprovar: false, mensagem: 'Falta o tempo.' }, { jarro: adm })).status,
      200,
    );
    assert.deepEqual([(await minha()).status, (await minha()).mensagem], ['rejeitada', 'Falta o tempo.']);

    assert.equal((await chamar('/publicacoes/enviar', dados('Cadeira 2'), { jarro: prof })).status, 200);
    assert.equal(
      (await chamar('/admin/publicacoes/decidir', { id, versao, aprovar: true }, { jarro: adm })).status,
      409,
      'a versão lida não é mais a atual',
    );
    const nova = (await minha()).versao;
    assert.equal((await chamar('/admin/publicacoes/decidir', { id, versao: nova, aprovar: true }, { jarro: adm })).status, 200);
    assert.equal(await noAr(), 'Cadeira 2');

    assert.equal((await chamar('/publicacoes/enviar', dados('Cadeira 3'), { jarro: prof })).status, 200);
    assert.equal(await noAr(), 'Cadeira 2', 'a aprovada segue no ar durante a análise');
    assert.equal((await chamar('/admin/publicacoes/retirar', { id, mensagem: 'Postura com erro.' }, { jarro: adm })).status, 200);
    assert.equal(await noAr(), undefined);
    assert.equal((await chamar('/publicacoes/excluir', { id }, { jarro: prof })).status, 200);
  });

  it('a do admin entra no ar na hora', async () => {
    const adm = await entrarComo('admin');
    const id = crypto.randomUUID();
    const r = await chamar(
      '/publicacoes/enviar',
      { id, nome: 'Oficial', descricao: 'Feita pelo Maluvya.', itens: [{ pose: 'gato', duracao: null }], descanso: null },
      { jarro: adm },
    );
    assert.equal((r.corpo?.publicacao as { noAr: boolean }).noAr, true);
    assert.equal((await chamar('/publicacoes/excluir', { id }, { jarro: adm })).status, 200);
  });
});

describe('preferências, histórico, perfil e link', () => {
  type Dias = { dias: string[]; recentes: { id: string }[] };
  const pratica = (id: string) => ({
    id,
    tipo: 'postura',
    alvo: 'gato',
    nome: 'Gato',
    dia: new Date().toISOString().slice(0, 10),
    segundos: 60,
    posturas: 1,
  });

  it('o histórico guarda sem perguntar; repetir não duplica; dá para apagar e desligar', async () => {
    const jarro = await entrarNaWeb(await contaConfirmada());
    const id = crypto.randomUUID();
    const ler = async () => (await chamar('/praticas', undefined, { jarro })).corpo as Dias;
    for (let i = 0; i < 2; i++) assert.deepEqual((await chamar('/praticas/registrar', pratica(id), { jarro })).corpo, { guardada: true });
    assert.deepEqual([(await ler()).dias, (await ler()).recentes.length], [[pratica(id).dia], 1]);
    assert.match(JSON.stringify((await chamar('/dados', undefined, { jarro })).corpo), /"praticas":\[\{[^\]]*"Gato"/);
    assert.equal((await chamar('/praticas/avaliar', { id, ajudou: 'sim' }, { jarro })).status, 200);
    assert.equal((await chamar('/admin/avaliacoes', undefined, { jarro })).status, 403);
    assert.equal((await chamar('/anotacoes/salvar', { pose: 'gato', texto: ' Devagar. ' }, { jarro })).status, 200);
    assert.deepEqual((await chamar('/anotacoes', undefined, { jarro })).corpo, { anotacoes: [{ pose: 'gato', texto: 'Devagar.' }] });
    assert.equal((await chamar('/anotacoes/salvar', { pose: 'gato', texto: '' }, { jarro })).status, 200);
    assert.deepEqual((await chamar('/anotacoes', undefined, { jarro })).corpo, { anotacoes: [] });
    assert.equal((await chamar('/anotacoes')).status, 401);
    assert.equal((await chamar('/praticas/limpar', {}, { jarro })).status, 200);
    const s = await chamar('/preferencias', { historico: false }, { jarro });
    assert.equal((s.corpo?.perfil as { preferencias: { historico?: boolean } }).preferencias.historico, false);
    assert.deepEqual((await chamar('/praticas/registrar', pratica(id), { jarro })).corpo, { guardada: false });
    assert.deepEqual(await ler(), { dias: [], recentes: [] });
    assert.equal((await chamar('/praticas/avaliar', { id, ajudou: 'sim' }, { jarro })).status, 404);
    assert.equal((await chamar('/praticas')).status, 401);
  });

  it('o perfil nasce quando a pessoa salva, some quando ela esconde, e a conta do outro não o muda', async () => {
    const [ana, bia] = [await entrarNaWeb(await contaConfirmada()), await entrarNaWeb(await contaConfirmada())];
    const salvar = (visivel: boolean) =>
      chamar('/perfis/salvar', { nome: 'Ana', apresentacao: 'Gosto de alongar.', visivel }, { jarro: ana });
    assert.deepEqual((await chamar('/perfis/meu', undefined, { jarro: ana })).corpo, { perfil: null });
    const { id } = (await salvar(true)).corpo?.perfil as { id: string };
    const visto = await chamar(`/perfis?id=${id}`, undefined, { jarro: bia });
    assert.equal((visto.corpo?.perfil as { papel: string }).papel, 'aluno');
    assert.doesNotMatch(JSON.stringify(visto.corpo), /@/, 'nunca o e-mail');
    assert.equal((await chamar('/admin/perfis/ocultar', { id, oculto: true }, { jarro: bia })).status, 403);
    await salvar(false);
    assert.equal((await chamar(`/perfis?id=${id}`, undefined, { jarro: bia })).status, 404);
  });

  it('só quem ensina cria link; desligado, ele para de abrir', async () => {
    const [aluno, prof] = await Promise.all([entrarNaWeb(await contaConfirmada()), entrarComo('professor')]);
    const nova = async (jarro: Jarro) => {
      const id = crypto.randomUUID();
      await chamar('/sequencias/salvar', { id, nome: 'Para o Zé', itens: [{ pose: 'gato', duracao: 30 }], descanso: null }, { jarro });
      return id;
    };
    assert.equal((await chamar('/sequencias/link', { id: await nova(aluno), ativo: true }, { jarro: aluno })).status, 403);
    const id = await nova(prof);
    const { link } = (await chamar('/sequencias/link', { id, ativo: true }, { jarro: prof })).corpo as { link: string };
    const abrir = (o: Opcoes) => chamar(`/sequencias/compartilhada?codigo=${link}`, undefined, o);
    assert.equal(((await abrir({ jarro: aluno })).corpo?.sequencia as { nome: string }).nome, 'Para o Zé');
    assert.equal((await abrir({})).status, 401, 'o link pede conta');
    assert.deepEqual((await chamar('/sequencias/link', { id, ativo: false }, { jarro: prof })).corpo, { link: null });
    assert.equal((await abrir({ jarro: aluno })).status, 404);
  });
});

describe('central de atendimento', () => {
  const PNG = new Uint8Array(
    Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'),
  );
  // As contas saem no fim, com os chamados: o painel local não fica cheio de teste.
  const pessoas: Jarro[] = [];
  const pessoa = async () => {
    const jarro = await entrarNaWeb(await contaConfirmada());
    pessoas.push(jarro);
    return jarro;
  };
  after(async () => {
    for (const jarro of pessoas) assert.equal((await chamar('/excluir', { senha }, { jarro })).status, 200);
  });
  type Msg = { texto: string; doAtendimento: boolean; anexos: { nome: string; url: string }[] };
  type C = { status: string; novidade: boolean; mensagens: Msg[]; suspeito?: boolean };
  const doCorpo = (r: { corpo: Corpo }) => r.corpo?.chamado as C;
  const abrir = (jarro: Jarro, attrs: Record<string, unknown> = {}) =>
    chamar(
      '/suporte/abrir',
      {
        id: crypto.randomUUID(),
        categoria: 'erro',
        assunto: 'O app travou',
        descricao: `Fechou sozinho na postura ${crypto.randomUUID()}`,
        anexos: [],
        contexto: 'e2e',
        ...attrs,
      },
      { jarro },
    );
  const enviarArquivo = async (jarro: Jarro, conteudo: Uint8Array<ArrayBuffer> | string, nome = 'tela.png') => {
    const r = await chamar('/suporte/anexos', { nome, tipo: 'image/png', tamanho: conteudo.length }, { jarro });
    assert.equal(r.status, 200);
    const { id, url } = r.corpo as { id: string; url: string };
    assert.equal((await fetch(url, { method: 'PUT', headers: { 'content-type': 'image/png' }, body: conteudo })).status, 200);
    return id;
  };

  it('com anexo, nota interna que a pessoa não vê, resposta, réplica e solução', async () => {
    const [ana, bia, adm] = await Promise.all([pessoa(), pessoa(), entrarComo('admin')]);
    const id = crypto.randomUUID();
    const aberto = await abrir(ana, { id, anexos: [await enviarArquivo(ana, PNG)] });
    assert.equal(aberto.status, 200, JSON.stringify(aberto.corpo));
    const anexo = doCorpo(aberto).mensagens[0]!.anexos[0]!;
    assert.deepEqual(new Uint8Array(await (await fetch(anexo.url)).arrayBuffer()), PNG, 'o link temporário abre o arquivo');
    assert.equal((await chamar(`/suporte/chamado?id=${id}`, undefined, { jarro: bia })).status, 404);
    assert.equal((await chamar(`/admin/chamado?id=${id}`, undefined, { jarro: ana })).status, 403);

    const responder = (texto: string, interna: boolean) =>
      chamar('/admin/chamados/responder', { id: crypto.randomUUID(), chamadoId: id, texto, anexos: [], interna }, { jarro: adm });
    assert.equal((await responder('parece o bug 42', true)).status, 200);
    assert.equal((await responder('Qual o seu aparelho?', false)).status, 200);
    const lido = doCorpo(await chamar(`/suporte/chamado?id=${id}`, undefined, { jarro: ana }));
    assert.deepEqual(
      [lido.status, lido.novidade, lido.mensagens.map((m) => m.texto).slice(1)],
      ['aguardando', true, ['Qual o seu aparelho?']],
    );
    assert.doesNotMatch(JSON.stringify((await chamar('/dados', undefined, { jarro: ana })).corpo), /bug 42/);

    const replica = await chamar(
      '/suporte/responder',
      { id: crypto.randomUUID(), chamadoId: id, texto: 'Um Android', anexos: [] },
      { jarro: ana },
    );
    assert.equal(doCorpo(replica).status, 'em_atendimento');
    assert.equal(doCorpo(await chamar('/suporte/resolver', { id }, { jarro: ana })).status, 'resolvido');
  });

  it('arquivo que não é o que diz ser é recusado', async () => {
    const ana = await pessoa();
    const r = await abrir(ana, { anexos: [await enviarArquivo(ana, '<html><script>alert(1)</script>')] });
    assert.deepEqual([r.status, Object.keys((r.corpo?.campos as object) ?? {})], [400, ['anexos']]);
  });

  it('rajada em paralelo não fura o limite de 5', async () => {
    const ana = await pessoa();
    const status = (await Promise.all(Array.from({ length: 8 }, () => abrir(ana)))).map((r) => r.status);
    assert.deepEqual(status.sort(), [200, 200, 200, 200, 200, 429, 429, 429]);
  });

  it('texto igual ao de outra pessoa chega marcado; três spams suspendem o atendimento', async () => {
    const [ana, bia, adm] = await Promise.all([pessoa(), pessoa(), entrarComo('admin')]);
    const descricao = `Ganhe dinheiro fácil agora ${crypto.randomUUID()}`;
    assert.equal((await abrir(bia, { descricao })).status, 200);
    for (const n of [1, 2, 3]) {
      const id = crypto.randomUUID();
      assert.equal((await abrir(ana, { id, ...(n === 1 && { descricao }) })).status, 200);
      if (n === 1) assert.equal(doCorpo(await chamar(`/admin/chamado?id=${id}`, undefined, { jarro: adm })).suspeito, true);
      assert.equal((await chamar('/admin/chamados/alterar', { id, status: 'spam' }, { jarro: adm })).status, 200);
      assert.equal(doCorpo(await chamar(`/suporte/chamado?id=${id}`, undefined, { jarro: ana })).status, 'encerrado');
    }
    const r = await abrir(ana);
    assert.deepEqual([r.status, r.corpo], [403, { erro: 'suporte_bloqueado' }]);
  });
});
