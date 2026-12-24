// Ensaio de backup e restauração, só no Supabase local: `npm run ensaio:backup`.
// Copia o banco, restaura a cópia num banco vazio de nome próprio, compara tabela por tabela e o apaga.
import { execFileSync } from 'node:child_process';
import { conferir } from './local.ts';

const CONTAINER = 'supabase_db_maluvya';
const ENSAIO = 'maluvya_ensaio_restauracao';

const noBanco = (args: string[]) => execFileSync('docker', ['exec', CONTAINER, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sql = (banco: string, comando: string) =>
  noBanco(['psql', '-U', 'supabase_admin', '-d', banco, '-v', 'ON_ERROR_STOP=1', '-Atc', comando]).trim();

/** Uma linha por tabela, com quantas linhas ela tem e um resumo do conteúdo, e as contagens do que protege os dados. */
function retrato(banco: string): string[] {
  const tabelas = sql(
    banco,
    "select format('%I.%I', schemaname, tablename) from pg_tables where schemaname = 'public' or (schemaname = 'auth' and tablename in ('users', 'identities', 'mfa_factors')) order by 1",
  ).split(/\r?\n/);
  const linhas = tabelas.map(
    (t) =>
      `${t} ${sql(banco, `select count(*) || ' ' || coalesce(md5(string_agg(md5(x::text), '' order by md5(x::text))), '-') from ${t} x`)}`,
  );
  linhas.push(`políticas ${sql(banco, "select count(*) from pg_policies where schemaname = 'public'")}`);
  linhas.push(`funções ${sql(banco, "select count(*) from pg_proc where pronamespace = 'public'::regnamespace")}`);
  linhas.push(
    `gatilhos ${sql(banco, "select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid where not tgisinternal and c.relnamespace in ('public'::regnamespace, 'auth'::regnamespace)")}`,
  );
  return linhas;
}

const inicio = Date.now();
sql('postgres', `drop database if exists ${ENSAIO}`);
try {
  sql('postgres', `create database ${ENSAIO} template template0`);
  // Só os dois esquemas que guardam dados nossos: os demais são do próprio Supabase.
  noBanco([
    'bash',
    '-c',
    `set -o pipefail; psql -q -U supabase_admin -d ${ENSAIO} -c 'create schema if not exists extensions; create extension if not exists pgcrypto schema extensions; create extension if not exists "uuid-ossp" schema extensions; drop schema public' && pg_dump -U supabase_admin -d postgres -n public -n auth | psql -q -U supabase_admin -d ${ENSAIO} -v ON_ERROR_STOP=1 > /dev/null`,
  ]);
  const [antes, depois] = [retrato('postgres'), retrato(ENSAIO)];
  conferir(Object.fromEntries(antes.map((linha, i) => [`${linha} virou ${depois[i]}`, linha === depois[i]])));
  console.log(
    `Restauração conferida: ${antes.length - 3} tabelas iguais, com políticas, funções e gatilhos, em ${Math.round((Date.now() - inicio) / 1000)} s.`,
  );
} finally {
  sql('postgres', `drop database if exists ${ENSAIO}`);
}
