// O que os ensaios de operação dividem: os dados do Supabase local.
import { execSync } from 'node:child_process';
import path from 'node:path';

export const RAIZ = path.resolve(import.meta.dirname, '../../..');

/** Endereços e chaves do Supabase local que está no ar. Nunca aponta para produção. */
export function supabaseLocal() {
  const saida = execSync('npx supabase status -o env', { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const ler = (nome: string) => {
    const valor = saida.match(new RegExp(`^${nome}="?([^"\\r\\n]+)`, 'm'))?.[1];
    if (!valor) throw new Error('Supabase local fora do ar: rode npm run db:start');
    return valor;
  };
  return {
    MALUVYA_DB_URL: ler('DB_URL'),
    SUPABASE_URL: ler('API_URL'),
    SUPABASE_PUBLISHABLE_KEY: ler('PUBLISHABLE_KEY'),
    SUPABASE_SECRET_KEY: ler('SECRET_KEY'),
  };
}

/** Falha com os nomes do que não bateu. */
export function conferir(casos: Record<string, boolean>): void {
  const falhas = Object.entries(casos)
    .filter(([, ok]) => !ok)
    .map(([nome]) => nome);
  if (falhas.length) throw new Error(`não passou: ${falhas.join('; ')}`);
}

/** Valor abaixo do qual ficam `parte` (0 a 1) das medidas. */
export function percentil(medidas: number[], parte: number): number {
  const ordem = [...medidas].sort((a, b) => a - b);
  return ordem[Math.min(ordem.length - 1, Math.ceil(ordem.length * parte) - 1)] ?? 0;
}
