-- Central de atendimento: chamados, mensagens (com notas internas), anexos e proteção contra abuso.

create table public.chamados (
  -- Criado pelo app: repetir o pedido depois de uma queda de rede não duplica o chamado.
  id uuid primary key,
  numero bigint generated always as identity (start with 1001) unique,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  categoria text not null check (categoria in ('erro', 'duvida', 'sugestao', 'conta', 'conteudo', 'contato')),
  assunto text not null check (char_length(btrim(assunto)) between 1 and 120),
  status text not null default 'aberto'
    check (status in ('aberto', 'em_atendimento', 'aguardando', 'resolvido', 'encerrado', 'spam')),
  prioridade text not null default 'normal' check (prioridade in ('baixa', 'normal', 'alta', 'urgente')),
  responsavel_id uuid references auth.users (id) on delete set null,
  -- Aparelho e versão do app, para reproduzir erros.
  contexto text not null default '' check (char_length(contexto) <= 200),
  -- SHA-256 do texto normalizado: acha chamados iguais sem comparar textos.
  impressao text not null,
  suspeito boolean not null default false,
  sinais text[] not null default '{}',
  -- Há resposta do atendimento que a pessoa ainda não viu.
  novidade boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index chamados_usuario_idx on public.chamados (usuario_id, atualizado_em desc);
create index chamados_status_idx on public.chamados (status, atualizado_em desc);
create index chamados_impressao_idx on public.chamados (impressao, criado_em);
create index chamados_responsavel_idx on public.chamados (responsavel_id);

create table public.mensagens_chamado (
  id uuid primary key,
  chamado_id uuid not null references public.chamados (id) on delete cascade deferrable initially deferred,
  -- Admin que sai não leva embora a resposta que deu.
  autor_id uuid references auth.users (id) on delete set null,
  do_atendimento boolean not null default false,
  -- Nota interna: só admins veem.
  interna boolean not null default false,
  texto text not null check (char_length(btrim(texto)) between 1 and 4000),
  criado_em timestamptz not null default now(),
  constraint mensagens_interna_do_atendimento check (do_atendimento or not interna)
);
create index mensagens_chamado_idx on public.mensagens_chamado (chamado_id, criado_em);
create index mensagens_autor_idx on public.mensagens_chamado (autor_id, criado_em);

create table public.anexos (
  id uuid primary key,
  usuario_id uuid references auth.users (id) on delete set null,
  -- null = enviado e ainda não usado; some em um dia.
  mensagem_id uuid references public.mensagens_chamado (id) on delete cascade deferrable initially deferred,
  caminho text not null unique,
  nome text not null check (char_length(nome) between 1 and 150),
  tipo text not null,
  tamanho bigint not null check (tamanho > 0),
  criado_em timestamptz not null default now()
);
create index anexos_mensagem_idx on public.anexos (mensagem_id);
create index anexos_usuario_idx on public.anexos (usuario_id, criado_em);

-- Quem abusou do atendimento e até quando não pode usá-lo.
create table public.suporte_bloqueios (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  ate timestamptz not null,
  -- null = automático (chamados demais marcados como spam).
  por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now()
);

-- Visões salvas por cada admin na tela de atendimento.
create table public.filtros_atendimento (
  id uuid primary key,
  admin_id uuid not null references auth.users (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 40),
  filtros jsonb not null,
  criado_em timestamptz not null default now()
);
create index filtros_atendimento_admin_idx on public.filtros_atendimento (admin_id, criado_em);

-- ---------------------------------------------------------------------------
-- Arquivos: o Postgres não apaga objeto do Storage. Toda linha de anexo apagada (inclusive em
-- cascata, ao excluir a conta) deixa o caminho nesta fila, e a API apaga o arquivo.
-- ---------------------------------------------------------------------------
create table public.arquivos_a_apagar (
  caminho text primary key,
  criado_em timestamptz not null default now()
);
create function public.enfileirar_arquivo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.arquivos_a_apagar (caminho) values (old.caminho) on conflict do nothing;
  return old;
end;
$$;
revoke execute on function public.enfileirar_arquivo() from public, anon, authenticated;
create trigger anexos_apagado after delete on public.anexos
  for each row execute function public.enfileirar_arquivo();

-- Bucket privado, sem policy: só a chave secreta da API chega nele. O tipo aceito impede HTML e
-- SVG, que rodariam script ao serem abertos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anexos', 'anexos', false, 52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm', 'application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Permissões. A pessoa só LÊ o que é dela, e nunca nota interna nem os sinais de abuso. Toda
-- escrita passa pela API: pelo banco direto, daria para furar os limites contra spam.
-- ---------------------------------------------------------------------------
alter table public.chamados enable row level security;
alter table public.mensagens_chamado enable row level security;
alter table public.anexos enable row level security;
alter table public.suporte_bloqueios enable row level security;
alter table public.filtros_atendimento enable row level security;
alter table public.arquivos_a_apagar enable row level security;
revoke all on public.chamados, public.mensagens_chamado, public.anexos, public.suporte_bloqueios,
  public.filtros_atendimento, public.arquivos_a_apagar from anon, authenticated;
grant select, insert, update, delete on public.chamados, public.mensagens_chamado, public.anexos, public.suporte_bloqueios,
  public.filtros_atendimento, public.arquivos_a_apagar to service_role;
grant select (id, numero, usuario_id, categoria, assunto, status, novidade, criado_em, atualizado_em) on public.chamados to authenticated;
grant select (id, chamado_id, do_atendimento, interna, texto, criado_em) on public.mensagens_chamado to authenticated;
grant select (id, mensagem_id, caminho, nome, tipo, tamanho) on public.anexos to authenticated;

create policy "chamados: dono lê" on public.chamados
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "mensagens: dono do chamado lê, menos as internas" on public.mensagens_chamado
  for select to authenticated using (not interna and exists (select 1 from public.chamados c where c.id = chamado_id));
create policy "anexos: de mensagem que a pessoa pode ler" on public.anexos
  for select to authenticated using (exists (select 1 from public.mensagens_chamado m where m.id = mensagem_id));

-- E-mail de uma pessoa, para o atendimento (a service_role não lê auth.users).
create function public.email_de(p_usuario uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$ select email::text from auth.users where id = p_usuario $$;
revoke execute on function public.email_de(uuid) from public, anon, authenticated;
grant execute on function public.email_de(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Limpeza diária: agora também encerra chamados parados e descarta anexos nunca usados.
-- ---------------------------------------------------------------------------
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
  update public.chamados set status = 'encerrado'
    where status in ('aguardando', 'resolvido') and atualizado_em < now() - interval '14 days';
$$;

-- A cópia dos dados (LGPD) passa a incluir publicações e chamados. O resto não muda.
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
    'sessoes', coalesce((
      select jsonb_agg(jsonb_build_object('criada_em', s.created_at, 'ip', host(s.ip), 'dispositivo', s.user_agent) order by s.created_at)
      from auth.sessions s where s.user_id = u.id), '[]'::jsonb)
  )
  from auth.users u
  join public.perfis p on p.id = u.id
  where u.id = (select auth.uid());
$$;
