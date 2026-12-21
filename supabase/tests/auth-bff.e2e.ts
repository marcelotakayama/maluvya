// Teste ponta a ponta do BFF de auth contra o Supabase local.
// Rodar (com `npm run db:start` no ar): npm run db:test:auth
// Simula o navegador: manda Origin e guarda os cookies entre chamadas.
// Cria usuários com e-mail aleatório em example.com e os códigos são lidos no Mailpit.

const API = process.env.MALUVYA_API ?? 'http://localhost:54321/functions/v1/auth';
const MAILPIT = process.env.MALUVYA_MAILPIT ?? 'http://127.0.0.1:54324';
const ORIGEM = 'http://localhost:8081';

let falhas = 0;
function confere(cond: unknown, nome: string) {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${nome}`);
  if (!cond) falhas++;
}

const jarro = new Map<string, string>();
function guardarCookies(r: Response) {
  for (const c of r.headers.getSetCookie()) {
    const [par, ...attrs] = c.split(';');
    const [nome, valor] = [par.slice(0, par.indexOf('=')), par.slice(par.indexOf('=') + 1)];
    if (attrs.some((a) => /max-age=0\b/i.test(a.trim())) || valor === '') jarro.delete(nome);
    else jarro.set(nome, valor);
  }
}

async function chamar(rota: string, corpo?: unknown, opcoes: { origem?: string | null; cookies?: boolean } = {}) {
  const origem = opcoes.origem === undefined ? ORIGEM : opcoes.origem;
  const h: Record<string, string> = {};
  if (origem) h.Origin = origem;
  if (corpo !== undefined) h['Content-Type'] = 'application/json';
  if (opcoes.cookies !== false && jarro.size) h.Cookie = [...jarro].map(([k, v]) => `${k}=${v}`).join('; ');
  const r = await fetch(API + rota, { method: corpo === undefined ? 'GET' : 'POST', headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  guardarCookies(r);
  return { status: r.status, corpo: (await r.json().catch(() => null)) as Record<string, unknown> | null, r };
}

async function codigoDoEmail(para: string): Promise<string | null> {
  for (let i = 0; i < 20; i++) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${para}"`)}`);
    const lista = (await r.json()) as { messages: { ID: string }[] };
    if (lista.messages?.length) {
      const m = (await (await fetch(`${MAILPIT}/api/v1/message/${lista.messages[0].ID}`)).json()) as { Text: string };
      return m.Text.match(/\b(\d{6})\b/)?.[1] ?? null;
    }
    await new Promise((ok) => setTimeout(ok, 300));
  }
  return null;
}

const email = `teste-${crypto.randomUUID().slice(0, 8)}@example.com`;
const senha = `Ioga-${crypto.randomUUID()}`;

// CSRF e validação
confere((await chamar('/entrar', { email, senha }, { origem: 'https://malicioso.example' })).status === 403, 'origem estranha é recusada');
confere((await chamar('/sessao', undefined, { origem: null })).status === 403, 'rota com cookie exige Origin');
confere((await chamar('/cadastro', { email })).status === 400, 'cadastro incompleto é recusado');
confere(
  (await chamar('/cadastro', { nome: 'Ana', email, senha, maiorDeIdade: false, aceite: true })).status === 400,
  'cadastro sem 18+ é recusado',
);
// Corpo grande é recusado antes do parse: com Content-Length e em pedaços, sem ele.
const enorme = JSON.stringify({ nome: 'x'.repeat(20_000), email, senha, maiorDeIdade: true, aceite: true });
const grande = await fetch(API + '/cadastro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: enorme });
confere(grande.status === 413, 'corpo acima de 8 KB é recusado (413)');
const pedacos = new ReadableStream({
  start(c) {
    for (let i = 0; i < 20; i++) c.enqueue(new TextEncoder().encode(' '.repeat(1024)));
    c.enqueue(new TextEncoder().encode('{}'));
    c.close();
  },
});
const semTamanho = await fetch(API + '/cadastro', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: pedacos,
  duplex: 'half',
} as RequestInit);
confere(semTamanho.status === 413, 'corpo grande sem Content-Length também é recusado (413)');

const vazada = await chamar('/cadastro', { nome: 'Ana', email, senha: 'password123', maiorDeIdade: true, aceite: true });
confere(vazada.corpo?.erro === 'senha_vazada', 'senha vazada é recusada');

// Cadastro e verificação
const cad = await chamar('/cadastro', { nome: 'Ana Teste', email, senha, maiorDeIdade: true, aceite: true }, { origem: null });
confere(cad.status === 200, 'cadastro sem Origin (app nativo) funciona');
const repetido = await chamar('/cadastro', { nome: 'Outra', email, senha: `X-${crypto.randomUUID()}`, maiorDeIdade: true, aceite: true });
confere(repetido.status === 200 && repetido.corpo?.ok === true, 'e-mail repetido recebe a mesma resposta (sem enumeração)');

// Conta não confirmada + senha errada: tem que ser igual a qualquer senha errada,
// senão a resposta revela quais e-mails têm cadastro pendente.
confere(
  (await chamar('/entrar', { email, senha: 'errada-123' })).corpo?.erro === 'credenciais',
  'conta não confirmada com senha errada: mesma mensagem genérica',
);
const antes = await chamar('/entrar', { email, senha });
confere(antes.corpo?.erro === 'email_nao_confirmado', 'login antes de confirmar pede o código');

confere((await chamar('/verificar', { email, codigo: '000000', senha })).corpo?.erro === 'codigo_invalido', 'código errado é recusado');
const codigo = await codigoDoEmail(email);
confere(codigo, 'e-mail com o código chegou ao Mailpit');
const ver = await chamar('/verificar', { email, codigo, senha, nome: 'Ana Teste' });
confere(ver.status === 200 && (ver.corpo?.perfil as { nome?: string })?.nome === 'Ana Teste', 'código certo entra e traz o perfil');
const sc = ver.r.headers.getSetCookie().join(' | ');
confere(/HttpOnly/i.test(sc) && /SameSite=Lax/i.test(sc) && /Secure/i.test(sc), 'cookies HttpOnly, Secure e SameSite=Lax');
confere(!JSON.stringify(ver.corpo).includes('token'), 'nenhum token no corpo da resposta');

// Sessão por cookie
const s1 = await chamar('/sessao');
confere(s1.corpo?.logado === true && s1.corpo?.email === email, 'sessão lida pelo cookie');
const semCookie = await chamar('/sessao', undefined, { cookies: false });
confere(semCookie.corpo?.logado === false, 'sem cookie não há sessão');

// Renovação: só o refresh token
const rt = jarro.get('mlv_rt')!;
jarro.delete('mlv_at');
const renovada = await chamar('/sessao');
confere(renovada.corpo?.logado === true && jarro.has('mlv_at') && jarro.get('mlv_rt') !== rt, 'refresh renova e gira o token');

// Sair revoga
const rtAtual = jarro.get('mlv_rt')!;
const saiu = await chamar('/sair', {});
confere(saiu.status === 200 && jarro.size === 0, 'sair apaga os cookies');
jarro.set('mlv_rt', rtAtual);
const reuso = await chamar('/sessao');
confere(reuso.corpo?.logado === false, 'refresh token revogado não volta a entrar');
jarro.clear();

// Login com senha
confere((await chamar('/entrar', { email, senha: 'errada-123' })).corpo?.erro === 'credenciais', 'senha errada: mensagem genérica');
confere(
  (await chamar('/entrar', { email: 'ninguem-' + email, senha: 'errada-123' })).corpo?.erro === 'credenciais',
  'e-mail inexistente: mesma mensagem',
);
const ent = await chamar('/entrar', { email, senha });
confere(ent.status === 200 && ent.corpo?.logado === true, 'login com senha funciona');
await chamar('/sair', {});

// E-mails de recuperação e de acesso: só código, nunca link com token. Pedidos direto ao Auth
// com a chave pública e um redirect de esquema próprio, como faria um atacante.
const AUTH = process.env.MALUVYA_AUTH ?? 'http://127.0.0.1:54321/auth/v1';
const CHAVE = process.env.MALUVYA_CHAVE_PUBLICA ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
async function textoDoEmail(para: string, assunto: string): Promise<string | null> {
  for (let i = 0; i < 20; i++) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${para}" subject:"${assunto}"`)}`);
    const lista = (await r.json()) as { messages: { ID: string }[] };
    if (lista.messages?.length) {
      const m = (await (await fetch(`${MAILPIT}/api/v1/message/${lista.messages[0].ID}`)).json()) as { Text: string; HTML: string };
      return `${m.Text}\n${m.HTML}`;
    }
    await new Promise((ok) => setTimeout(ok, 300));
  }
  return null;
}
// Cadastro antecipado por terceiro: quem confirma o código define a senha e o nome.
const alvo = `vitima-${crypto.randomUUID().slice(0, 8)}@example.com`;
const senhaAtacante = `Ataque-${crypto.randomUUID()}`;
const senhaVitima = `Vitima-${crypto.randomUUID()}`;
await chamar('/cadastro', { nome: 'Atacante', email: alvo, senha: senhaAtacante, maiorDeIdade: true, aceite: true }, { origem: null });
await chamar('/cadastro', { nome: 'Vítima', email: alvo, senha: senhaVitima, maiorDeIdade: true, aceite: true });
const confirmou = await chamar('/verificar', { email: alvo, codigo: await codigoDoEmail(alvo), senha: senhaVitima, nome: 'Vítima' });
confere(confirmou.status === 200 && (confirmou.corpo?.perfil as { nome?: string })?.nome === 'Vítima', 'conta confirmada fica com o nome de quem confirmou');
confere((await chamar('/sessao')).corpo?.logado === true, 'sessão de quem confirmou continua válida');
await chamar('/sair', {});
confere((await chamar('/entrar', { email: alvo, senha: senhaAtacante })).corpo?.erro === 'credenciais', 'senha do cadastro antecipado não entra mais');
const vitimaEntra = await chamar('/entrar', { email: alvo, senha: senhaVitima });
confere(vitimaEntra.status === 200, 'senha de quem confirmou entra');
await chamar('/sair', {});

// Recuperação e acesso usam o mesmo limite de 1 e-mail por minuto por conta: uma conta para cada.
async function contaConfirmada(): Promise<string> {
  const e = `conf-${crypto.randomUUID().slice(0, 8)}@example.com`;
  await chamar('/cadastro', { nome: 'Conta Teste', email: e, senha, maiorDeIdade: true, aceite: true });
  await chamar('/verificar', { email: e, codigo: await codigoDoEmail(e), senha });
  await chamar('/sair', {});
  return e;
}
for (const [rota, assunto, nome, alvo] of [
  ['/recover', 'redefinir a senha', 'recuperação', email],
  ['/otp', 'código de acesso', 'acesso por e-mail', await contaConfirmada()],
] as const) {
  await fetch(`${AUTH}${rota}?redirect_to=${encodeURIComponent('maluvya://')}`, {
    method: 'POST',
    headers: { apikey: CHAVE, 'Content-Type': 'application/json' },
    body: JSON.stringify(rota === '/otp' ? { email: alvo, create_user: false } : { email: alvo }),
  });
  const texto = await textoDoEmail(alvo, assunto);
  confere(texto && /\b\d{6}\b/.test(texto) && !/https?:|maluvya:|token=|href=/i.test(texto), `e-mail de ${nome}: só código, sem link`);
}

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
