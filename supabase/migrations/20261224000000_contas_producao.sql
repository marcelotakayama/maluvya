-- Contas prontas para produção: exclusão, exportação dos dados e limpeza automática.

-- ---------------------------------------------------------------------------
-- excluir_conta: apaga o usuário; tudo dele cai em cascata (perfil, consentimentos,
-- histórico de papel, sessões). Devolve 'excluida', 'inexistente' ou 'ultimo_admin'
-- (o sistema nunca fica sem admin). O lock evita que os dois últimos admins saiam juntos.
-- ---------------------------------------------------------------------------
create function public.excluir_conta(p_usuario uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_papel public.papel;
begin
  perform pg_advisory_xact_lock(hashtextextended('maluvya:admins', 0));
  select papel into v_papel from public.perfis where id = p_usuario for update;
  if v_papel = 'admin'
     and not exists (select 1 from public.perfis where papel = 'admin' and id <> p_usuario) then
    return 'ultimo_admin';
  end if;
  delete from auth.users where id = p_usuario;
  if not found then
    return 'inexistente';
  end if;
  return 'excluida';
end;
$$;

revoke execute on function public.excluir_conta(uuid) from public, anon, authenticated;
grant execute on function public.excluir_conta(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- exportar_dados: tudo o que guardamos sobre quem está logado (LGPD, art. 18).
-- Só enxerga auth.uid(); nunca inclui a senha (nem o hash) ou tokens.
-- ---------------------------------------------------------------------------
create function public.exportar_dados()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'conta', jsonb_build_object(
      'email', u.email, 'criada_em', u.created_at,
      'email_confirmado_em', u.email_confirmed_at, 'ultimo_acesso_em', u.last_sign_in_at),
    'perfil', jsonb_build_object(
      'nome', p.nome, 'papel', p.papel, 'preferencias', p.preferencias,
      'maior_de_idade_declarado_em', p.maior_de_idade_em, 'atualizado_em', p.atualizado_em),
    'consentimentos', coalesce((
      select jsonb_agg(jsonb_build_object('documento', c.documento, 'versao', c.versao, 'aceito_em', c.aceito_em) order by c.id)
      from public.consentimentos c where c.usuario_id = u.id), '[]'::jsonb),
    'trocas_de_papel', coalesce((
      select jsonb_agg(jsonb_build_object('de', t.de, 'para', t.para, 'em', t.em) order by t.id)
      from public.trocas_papel t where t.usuario_id = u.id), '[]'::jsonb),
    'sessoes', coalesce((
      select jsonb_agg(jsonb_build_object('criada_em', s.created_at, 'ip', host(s.ip), 'dispositivo', s.user_agent) order by s.created_at)
      from auth.sessions s where s.user_id = u.id), '[]'::jsonb)
  )
  from auth.users u
  join public.perfis p on p.id = u.id
  where u.id = (select auth.uid());
$$;

revoke execute on function public.exportar_dados() from public, anon;
grant execute on function public.exportar_dados() to authenticated;

-- ---------------------------------------------------------------------------
-- Limpeza diária: tentativas antigas (sobram quando a chave nunca mais aparece) e
-- cadastros que nunca confirmaram o e-mail. Guardar menos dado pessoal, por menos tempo.
-- ---------------------------------------------------------------------------
create function public.limpar_expirados()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.limites_auth where criado_em < now() - interval '1 day';
  delete from auth.users where email_confirmed_at is null and created_at < now() - interval '7 days';
$$;

revoke execute on function public.limpar_expirados() from public, anon, authenticated;

create index limites_auth_criado_em_idx on public.limites_auth (criado_em);

create extension if not exists pg_cron;
-- 06:17 UTC = 03:17 em Brasília.
select cron.schedule('maluvya-limpar-expirados', '17 6 * * *', 'select public.limpar_expirados()');
