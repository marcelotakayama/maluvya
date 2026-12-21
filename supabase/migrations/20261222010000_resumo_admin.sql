-- Painel de administração: resumo das contas e listagem com a confirmação do e-mail.

-- Contas por papel (só as confirmadas), novas na semana e as que ainda esperam o código.
create function public.resumo_usuarios()
returns table (total bigint, alunos bigint, professores bigint, admins bigint, novos_7_dias bigint, pendentes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    count(*) filter (where u.email_confirmed_at is not null),
    count(*) filter (where u.email_confirmed_at is not null and p.papel = 'aluno'),
    count(*) filter (where u.email_confirmed_at is not null and p.papel = 'professor'),
    count(*) filter (where u.email_confirmed_at is not null and p.papel = 'admin'),
    count(*) filter (where u.email_confirmed_at is not null and p.criado_em > now() - interval '7 days'),
    count(*) filter (where u.email_confirmed_at is null)
  from public.perfis p
  join auth.users u on u.id = p.id;
$$;

-- A listagem passa a dizer se a conta já confirmou o e-mail (muda o retorno: recria).
drop function public.listar_usuarios(text, integer, integer);

create function public.listar_usuarios(p_busca text, p_limite integer, p_deslocamento integer)
returns table (id uuid, email text, nome text, papel public.papel, criado_em timestamptz, confirmado boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, u.email::text, p.nome, p.papel, p.criado_em, u.email_confirmed_at is not null
  from public.perfis p
  join auth.users u on u.id = p.id
  where p_busca = '' or position(lower(p_busca) in lower(u.email)) > 0
  order by p.criado_em desc, p.id
  limit least(greatest(p_limite, 1), 100)
  offset greatest(p_deslocamento, 0);
$$;

revoke execute on function public.resumo_usuarios() from public, anon, authenticated;
revoke execute on function public.listar_usuarios(text, integer, integer) from public, anon, authenticated;
grant execute on function public.resumo_usuarios() to service_role;
grant execute on function public.listar_usuarios(text, integer, integer) to service_role;

-- A busca exata por e-mail também diz se a conta confirmou.
drop function public.usuario_por_email(text);

create function public.usuario_por_email(p_email text)
returns table (id uuid, email text, nome text, papel public.papel, criado_em timestamptz, confirmado boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, u.email::text, p.nome, p.papel, p.criado_em, u.email_confirmed_at is not null
  from public.perfis p
  join auth.users u on u.id = p.id
  where lower(u.email) = lower(btrim(p_email));
$$;

revoke execute on function public.usuario_por_email(text) from public, anon, authenticated;
grant execute on function public.usuario_por_email(text) to service_role;
