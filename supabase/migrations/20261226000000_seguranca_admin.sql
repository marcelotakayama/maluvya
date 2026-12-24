-- Segurança do admin: registro do que ele faz com dados e conteúdo de outras pessoas, e saída
-- de emergência para quem perdeu o aplicativo da verificação em duas etapas.

create table public.acoes_admin (
  id bigint generated always as identity primary key,
  -- Admin excluído não apaga o histórico; sem o id, a linha não identifica mais ninguém.
  admin_id uuid references auth.users (id) on delete set null,
  acao text not null check (char_length(acao) between 1 and 40),
  -- Chamado, pessoa ou publicação. Sem FK: o registro continua depois que o alvo é apagado.
  alvo_id uuid not null,
  detalhe jsonb not null default '{}',
  em timestamptz not null default now()
);
create index acoes_admin_admin_idx on public.acoes_admin (admin_id, em desc);
create index acoes_admin_alvo_idx on public.acoes_admin (alvo_id);
create index acoes_admin_em_idx on public.acoes_admin (em);

comment on table public.acoes_admin is 'O que cada admin abriu, respondeu ou decidiu. Só se acrescenta; sai depois de 1 ano.';

alter table public.acoes_admin enable row level security;
revoke all on public.acoes_admin from anon, authenticated, service_role;
grant select, insert on public.acoes_admin to service_role;

-- ---------------------------------------------------------------------------
-- Tira a verificação em duas etapas de uma conta e encerra as sessões. Só pela linha de comando
-- (npm run duas-etapas:remover), depois de confirmar quem pediu. false = a conta não existe.
-- ---------------------------------------------------------------------------
create function public.remover_duas_etapas(p_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(btrim(p_email));
  if not found then
    return false;
  end if;
  delete from auth.mfa_factors where user_id = v_id;
  delete from auth.sessions where user_id = v_id;
  return true;
end;
$$;
revoke execute on function public.remover_duas_etapas(text) from public, anon, authenticated;
grant execute on function public.remover_duas_etapas(text) to service_role;

-- Limpeza diária: o registro de ações fica 1 ano. O resto não muda.
create or replace function public.limpar_expirados()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.limites_auth where criado_em < now() - interval '1 day';
  delete from auth.users where email_confirmed_at is null and created_at < now() - interval '7 days';
  delete from public.anexos where mensagem_id is null and criado_em < now() - interval '1 day';
  delete from public.suporte_bloqueios where ate < now();
  delete from public.acoes_admin where em < now() - interval '1 year';
  update public.chamados set status = 'encerrado'
    where status in ('aguardando', 'resolvido') and atualizado_em < now() - interval '14 days';
$$;

-- A cópia dos dados (LGPD) passa a incluir as ações de quem é ou foi admin. O resto não muda.
create or replace function public.exportar_dados()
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
    'sequencias', coalesce((
      select jsonb_agg(jsonb_build_object('nome', s.nome, 'itens', s.itens, 'descanso', s.descanso,
        'criada_em', s.criado_em, 'atualizada_em', s.atualizado_em) order by s.criado_em)
      from public.sequencias s where s.usuario_id = u.id), '[]'::jsonb),
    'publicacoes', coalesce((
      select jsonb_agg(jsonb_build_object('nome', s.nome, 'descricao', s.descricao, 'itens', s.itens, 'descanso', s.descanso,
        'status', s.status, 'mensagem', s.mensagem, 'enviada_em', s.enviada_em) order by s.enviada_em)
      from public.publicacoes s where s.autor_id = u.id), '[]'::jsonb),
    'chamados', coalesce((
      select jsonb_agg(jsonb_build_object('numero', c.numero, 'categoria', c.categoria, 'assunto', c.assunto,
        'aberto_em', c.criado_em, 'aparelho', c.contexto,
        'mensagens', (
          select jsonb_agg(jsonb_build_object('do_atendimento', m.do_atendimento, 'texto', m.texto, 'em', m.criado_em,
            'anexos', (select coalesce(jsonb_agg(a.nome), '[]'::jsonb) from public.anexos a where a.mensagem_id = m.id)) order by m.criado_em)
          from public.mensagens_chamado m where m.chamado_id = c.id and not m.interna)) order by c.criado_em)
      from public.chamados c where c.usuario_id = u.id), '[]'::jsonb),
    'acoes_de_admin', coalesce((
      select jsonb_agg(jsonb_build_object('acao', a.acao, 'em', a.em) order by a.id)
      from public.acoes_admin a where a.admin_id = u.id), '[]'::jsonb),
    'sessoes', coalesce((
      select jsonb_agg(jsonb_build_object('criada_em', s.created_at, 'ip', host(s.ip), 'dispositivo', s.user_agent) order by s.created_at)
      from auth.sessions s where s.user_id = u.id), '[]'::jsonb)
  )
  from auth.users u
  join public.perfis p on p.id = u.id
  where u.id = (select auth.uid());
$$;
