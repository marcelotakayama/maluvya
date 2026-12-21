-- Papéis de usuário: aluno (padrão), professor e admin.
-- Regras: ninguém escolhe o próprio papel (sem grant de update na coluna, o trigger de
-- cadastro ignora os metadados); só a service role troca papéis, por trocar_papel(),
-- que grava o histórico e encerra as sessões de quem mudou, tudo numa transação.

create type public.papel as enum ('aluno', 'professor', 'admin');

alter table public.perfis
  add column papel public.papel not null default 'aluno';

comment on column public.perfis.papel is 'Só muda por public.trocar_papel (service role); o dono só lê.';

-- O grant de select da tabela já cobre a coluna nova; o de update é por coluna e não a inclui.

-- ---------------------------------------------------------------------------
-- Histórico de trocas (só se acrescenta)
-- ---------------------------------------------------------------------------
create table public.trocas_papel (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  de public.papel not null,
  para public.papel not null,
  -- Quem trocou; null = sistema (linha de comando). Admin excluído não apaga o histórico.
  por uuid references auth.users (id) on delete set null,
  em timestamptz not null default now()
);

create index trocas_papel_usuario_idx on public.trocas_papel (usuario_id);

comment on table public.trocas_papel is 'Toda troca de papel: de quem, de qual para qual, por quem e quando.';

alter table public.trocas_papel enable row level security;
-- Sem policy e sem grant para anon/authenticated: só a service role lê.
revoke all on public.trocas_papel from anon, authenticated;
grant select on public.trocas_papel to service_role;

-- ---------------------------------------------------------------------------
-- trocar_papel: troca, registra e derruba as sessões, numa transação.
-- Devolve o papel anterior, ou null se o usuário não existe.
-- Ninguém troca o próprio papel por aqui (o sistema, por = null, pode).
-- ---------------------------------------------------------------------------
create function public.trocar_papel(p_por uuid, p_alvo uuid, p_papel public.papel)
returns public.papel
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_anterior public.papel;
begin
  if p_por is not null and p_por = p_alvo then
    raise exception 'proprio_papel' using errcode = '22023';
  end if;

  select papel into v_anterior from public.perfis where id = p_alvo for update;
  if not found then
    return null;
  end if;
  if v_anterior = p_papel then
    return v_anterior;
  end if;

  update public.perfis set papel = p_papel where id = p_alvo;
  insert into public.trocas_papel (usuario_id, de, para, por)
  values (p_alvo, v_anterior, p_papel, p_por);
  -- Encerra as sessões: os tokens de renovação deixam de valer.
  delete from auth.sessions where user_id = p_alvo;

  return v_anterior;
end;
$$;

-- ---------------------------------------------------------------------------
-- Busca de usuários para a administração (e-mail vem de auth.users).
-- ---------------------------------------------------------------------------
create function public.listar_usuarios(p_busca text, p_limite integer, p_deslocamento integer)
returns table (id uuid, email text, nome text, papel public.papel, criado_em timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, u.email::text, p.nome, p.papel, p.criado_em
  from public.perfis p
  join auth.users u on u.id = p.id
  where p_busca = '' or position(lower(p_busca) in lower(u.email)) > 0
  order by p.criado_em desc, p.id
  limit least(greatest(p_limite, 1), 100)
  offset greatest(p_deslocamento, 0);
$$;

create function public.usuario_por_email(p_email text)
returns table (id uuid, email text, nome text, papel public.papel, criado_em timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, u.email::text, p.nome, p.papel, p.criado_em
  from public.perfis p
  join auth.users u on u.id = p.id
  where lower(u.email) = lower(btrim(p_email));
$$;

-- Papel de quem está logado, para policies futuras (ex.: só professor publica sequência).
create function public.papel_atual()
returns public.papel
language sql
stable
security definer
set search_path = ''
as $$
  select papel from public.perfis where id = (select auth.uid());
$$;

revoke execute on function public.trocar_papel(uuid, uuid, public.papel) from public, anon, authenticated;
revoke execute on function public.listar_usuarios(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.usuario_por_email(text) from public, anon, authenticated;
revoke execute on function public.papel_atual() from public, anon;
grant execute on function public.trocar_papel(uuid, uuid, public.papel) to service_role;
grant execute on function public.listar_usuarios(text, integer, integer) to service_role;
grant execute on function public.usuario_por_email(text) to service_role;
grant execute on function public.papel_atual() to authenticated, service_role;
