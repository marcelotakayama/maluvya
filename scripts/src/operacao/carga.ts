// Carga na API, contra o Supabase local: `npm run carga`. Leva uns 25 segundos.
// Sobe um serviço só para o teste, com os limites por IP altos (todo pedido sai desta máquina).
// Os números valem para comparar antes e depois de uma mudança; os de produção dependem da hospedagem.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { conferir, percentil, RAIZ, supabaseLocal } from './local.ts';

const PESSOAS = 50;
const SEGUNDOS = 10;
const P95_MAXIMO_MS = 500;
const PORTA = 4020;
const API = `http://127.0.0.1:${PORTA}`;

const servico = spawn(process.execPath, ['src/principal/main.ts'], {
  cwd: path.join(RAIZ, 'backend'),
  env: { ...process.env, ...supabaseLocal(), PORT: String(PORTA), MALUVYA_LIMITE_GERAL: '10000000', MALUVYA_LIMITE_IP: '10000000' },
  stdio: ['ignore', 'pipe', 'inherit'],
});

type Medida = { rota: string; ms: number; ok: boolean };

async function pedir(rota: string, token: string): Promise<Medida> {
  const inicio = performance.now();
  const r = await fetch(API + rota, { headers: { Authorization: `Bearer ${token}` } });
  await r.arrayBuffer();
  return { rota, ms: performance.now() - inicio, ok: r.status === 200 };
}

try {
  await new Promise<void>((ok, erro) => {
    servico.stdout.on('data', (b: Buffer) => b.toString().includes('ouvindo na porta') && ok());
    servico.on('exit', () => erro(new Error('o serviço não subiu')));
  });
  // Conta de teste da seed (supabase/seed.sql), só existe no banco local.
  const entrada = await fetch(`${API}/contas/entrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'aluno@example.com', senha: 'aluno-maluvya-teste' }),
  });
  const token = JSON.stringify(await entrada.json()).match(/"acesso":"([^"]+)"/)?.[1];
  if (!token) throw new Error('a conta de teste não entrou: rode npm run db:reset, que recria a seed');

  const medidas: Medida[] = [];
  const fim = Date.now() + SEGUNDOS * 1000;
  await Promise.all(
    Array.from({ length: PESSOAS }, async () => {
      while (Date.now() < fim) for (const rota of ['/contas/sessao', '/sequencias', '/publicacoes']) medidas.push(await pedir(rota, token));
    }),
  );

  const rotas = [...new Set(medidas.map((m) => m.rota))];
  console.log(`${PESSOAS} pessoas ao mesmo tempo, ${Math.round(medidas.length / SEGUNDOS)} pedidos por segundo`);
  for (const rota of rotas) {
    const ms = medidas.filter((m) => m.rota === rota).map((m) => m.ms);
    console.log(`${rota.padEnd(18)} metade em ${Math.round(percentil(ms, 0.5))} ms, 95% em ${Math.round(percentil(ms, 0.95))} ms`);
  }
  const falhas = medidas.filter((m) => !m.ok).length;
  conferir({
    [`${falhas} pedidos com erro`]: falhas === 0,
    [`95% dos pedidos em até ${P95_MAXIMO_MS} ms`]:
      percentil(
        medidas.map((m) => m.ms),
        0.95,
      ) <= P95_MAXIMO_MS,
  });
} finally {
  servico.kill();
}
