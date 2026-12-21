-- Limite de tentativas do BFF de auth (supabase/functions/auth).
-- O Auth limita por IP, mas pelo BFF todo mundo chega com o IP da função; e nada
-- limitava tentativas por e-mail (senha e código de 6 dígitos). Esta tabela guarda
-- uma linha por tentativa, com a chave em SHA-256 (nunca o e-mail ou o IP em claro).
-- Só a função, com a service role, usa a tabela e as funções.

create table public.limites_auth (
  id bigint generated always as identity primary key,
  chave text not null check (chave ~ '^[0-9a-f]{64}$'),
  criado_em timestamptz not null default now()
);

create index limites_auth_chave_idx on public.limites_auth (chave, criado_em);

comment on table public.limites_auth is 'Tentativas recentes no BFF de auth (chave = SHA-256 de e-mail ou IP). Só service_role.';

alter table public.limites_auth enable row level security;
-- Sem policy: anon e authenticated não veem nem escrevem nada (e também não têm grant).
revoke all on public.limites_auth from anon, authenticated;

-- Conta uma tentativa se ainda couber na janela. Devolve false quando o limite já foi
-- atingido. O lock por chave torna contar e gravar atômicos: pedidos em paralelo não
-- passam todos pela contagem antes de alguém gravar.
create function public.consumir_limite(p_chave text, p_limite integer, p_janela_segundos integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  usados integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_chave, 0));
  delete from public.limites_auth
    where chave = p_chave and criado_em < now() - make_interval(secs => p_janela_segundos);
  select count(*) into usados from public.limites_auth where chave = p_chave;
  if usados >= p_limite then
    return false;
  end if;
  insert into public.limites_auth (chave) values (p_chave);
  return true;
end;
$$;

-- Zera a contagem de uma chave (login ou código certos não contam como falha).
create function public.limpar_limite(p_chave text)
returns void
language sql
set search_path = ''
as $$
  delete from public.limites_auth where chave = p_chave;
$$;

revoke all on function public.consumir_limite(text, integer, integer) from public, anon, authenticated;
revoke all on function public.limpar_limite(text) from public, anon, authenticated;
grant execute on function public.consumir_limite(text, integer, integer) to service_role;
grant execute on function public.limpar_limite(text) to service_role;
grant select, insert, delete on public.limites_auth to service_role;
