-- Sequências: posturas em ordem, com tempos opcionais, criadas por cada pessoa.
-- `itens` é uma lista porque a sequência é sempre lida e salva inteira:
--   [{"pose": "<slug>", "duracao": <segundos> | null}, ...]  (null = sem tempo)
-- O formato de cada item é regra do backend (dominio/sequencias); aqui fica só o limite geral.

create table public.sequencias (
  -- Criado pelo app: repetir o mesmo pedido depois de uma queda de rede não duplica a sequência.
  id uuid primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  itens jsonb not null,
  -- Segundos entre uma postura e a próxima; null = sem descanso.
  descanso integer check (descanso between 5 and 1800),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint sequencias_itens_lista check (
    case when jsonb_typeof(itens) = 'array' then jsonb_array_length(itens) between 1 and 200 else false end
  )
);

create index sequencias_usuario_idx on public.sequencias (usuario_id, atualizado_em desc);

alter table public.sequencias enable row level security;
revoke all on public.sequencias from anon, authenticated;
grant select, delete on public.sequencias to authenticated;
grant insert (id, usuario_id, nome, itens, descanso) on public.sequencias to authenticated;
grant update (nome, itens, descanso) on public.sequencias to authenticated;

create policy "sequencias: dono lê" on public.sequencias
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "sequencias: dono cria" on public.sequencias
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "sequencias: dono altera" on public.sequencias
  for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "sequencias: dono apaga" on public.sequencias
  for delete to authenticated using (usuario_id = (select auth.uid()));

create trigger sequencias_atualizado_em
  before update on public.sequencias
  for each row execute function public.tocar_atualizado_em();

-- A cópia dos dados (LGPD) passa a incluir as sequências. O resto é igual ao da migration anterior.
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
    'sessoes', coalesce((
      select jsonb_agg(jsonb_build_object('criada_em', s.created_at, 'ip', host(s.ip), 'dispositivo', s.user_agent) order by s.created_at)
      from auth.sessions s where s.user_id = u.id), '[]'::jsonb)
  )
  from auth.users u
  join public.perfis p on p.id = u.id
  where u.id = (select auth.uid());
$$;
