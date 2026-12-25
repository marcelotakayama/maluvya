// Sobe o serviço da API e o site de teste, e traz os atalhos que os testes usam.
import { execSync, spawn } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import path from 'node:path';
import axe from 'axe-core';
import { chromium } from 'playwright-core';
import postgres from 'postgres';
import { servir } from './servidor.mjs';

const RAIZ = path.resolve(import.meta.dirname, '../..');
const BACKEND = path.join(RAIZ, 'backend');
export const PORTA_API = 4010;
export const PORTA_SITE = 8091;
const SITE = `http://localhost:${PORTA_SITE}`;
const MAILPIT = 'http://127.0.0.1:54324';
export const SENHA = `Ioga-${randomUUID()}`;

function supabaseLocal() {
  const saida = execSync('npx supabase status -o env', { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const ler = (nome) => saida.match(new RegExp(`^${nome}="?([^"\\r\\n]+)`, 'm'))?.[1] ?? '';
  return {
    MALUVYA_DB_URL: ler('DB_URL'),
    SUPABASE_URL: ler('API_URL'),
    SUPABASE_PUBLISHABLE_KEY: ler('PUBLISHABLE_KEY'),
    SUPABASE_SECRET_KEY: ler('SECRET_KEY'),
  };
}

/** Liga tudo; `desligar` fecha só o que foi aberto aqui. */
export async function ligar() {
  const env = {
    ...process.env,
    ...supabaseLocal(),
    PORT: String(PORTA_API),
    MALUVYA_ORIGENS: SITE,
    MALUVYA_LIMITE_IP: '1000',
    MALUVYA_LIMITE_GERAL: '5000',
  };
  const api = spawn(process.execPath, ['src/principal/main.ts'], { cwd: BACKEND, env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, erro) => {
    api.stdout.on('data', (b) => String(b).includes('ouvindo na porta') && ok());
    api.on('exit', (c) => erro(new Error(`a API saiu antes de subir (código ${c})`)));
  });
  const site = await servir(path.join(RAIZ, 'app', 'dist-teste'), PORTA_SITE);
  // O Chrome já instalado: nada é baixado, e na CI ele vem na imagem.
  const navegador = await chromium.launch({ channel: 'chrome' });
  return {
    navegador,
    papel: (email, papel) =>
      execSync(`"${process.execPath}" src/principal/papel.ts ${email} ${papel}`, { cwd: BACKEND, env, stdio: 'pipe' }),
    async desligar() {
      await navegador.close();
      site.closeAllConnections();
      site.close();
      api.kill();
      // As contas desta execução não ficam no banco de desenvolvimento.
      const sql = postgres(env.MALUVYA_DB_URL);
      await sql`delete from auth.users where email in ${sql(criados)}`;
      await sql.end();
    },
  };
}

/** Uma pessoa num celular, com o próprio navegador. */
export async function pessoa(navegador, { largura = 390, tema = 'light', idioma = 'pt-BR' } = {}) {
  const contexto = await navegador.newContext({
    viewport: { width: largura, height: 844 },
    locale: idioma,
    baseURL: SITE,
    colorScheme: tema,
  });
  // Script do teste, e não da página: a CSP não o alcança.
  await contexto.addInitScript(axe.source);
  const pagina = await contexto.newPage();
  pagina.setDefaultTimeout(15_000);
  const erros = [];
  pagina.on('pageerror', (e) => erros.push(e.message));
  pagina.on('console', (m) => /Content Security Policy|Hydration|hydrat/i.test(m.text()) && erros.push(m.text()));
  /** O último visível: a pilha de telas do app mantém as anteriores na página. */
  const el = (id) => pagina.getByTestId(id).filter({ visible: true }).last();
  return {
    pagina,
    erros,
    el,
    abrir: (rota) => pagina.goto(rota),
    clicar: (id) => el(id).click(),
    escrever: (id, texto) => el(id).fill(texto),
    ver: (id) => el(id).waitFor(),
    async texto(id) {
      await el(id).waitFor();
      return el(id).innerText();
    },
  };
}

const criados = [];
export function emailNovo(nome) {
  const email = `web-${nome}-${randomUUID().slice(0, 8)}@example.com`;
  criados.push(email);
  return email;
}

export async function codigoDoEmail(email, assunto = 'código') {
  for (let i = 0; i < 40; i++) {
    const { messages } = await (
      await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}" subject:"${assunto}"`)}`)
    ).json();
    if (messages?.[0]) {
      const m = await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json();
      return m.Text.match(/\b\d{8}\b/)[0];
    }
    await new Promise((ok) => setTimeout(ok, 250));
  }
  throw new Error('o código não chegou');
}

/** Código que o aplicativo autenticador mostraria agora (TOTP, RFC 6238). */
export function codigoDoApp(segredo) {
  const bits = [...segredo.replace(/\s/g, '')]
    .map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'))
    .join('');
  const passo = Buffer.alloc(8);
  passo.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const h = createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2))))
    .update(passo)
    .digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** Acessibilidade da tela aberta: contraste, nomes, papéis e estrutura (WCAG 2.2 A e AA). Junta em `p.erros`. */
export async function acessivel(p, tela) {
  // Animação no meio do caminho mudaria as cores medidas.
  await p.pagina.waitForTimeout(400);
  const { violations } = await p.pagina.evaluate(() =>
    globalThis.axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      // Experimental: junta sem espaço os textos de dois blocos ("ÁguiaGarudasana") e acusa rótulo certo.
      rules: { 'label-content-name-mismatch': { enabled: false } },
    }),
  );
  const achados = violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.nodes
        .slice(0, 3)
        .map((n) => `${n.html.slice(0, 200)} ${n.any[0]?.message ?? ''}`)
        .join('\n   ')}`,
  );
  p.erros.push(...achados.map((a) => `${tela}: ${a}`));
}

/** Nada sai pela lateral: numa tela de 320 px, é também o que garante a leitura com zoom de 400%. */
export async function cabeNaLargura(p, tela) {
  const sobra = await p.pagina.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (sobra > 0) p.erros.push(`${tela} passa ${sobra}px da largura`);
}
