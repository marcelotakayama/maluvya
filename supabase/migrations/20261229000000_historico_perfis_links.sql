-- Histórico de práticas (só de quem ativa), perfil público e link de sequência.

-- ---------------------------------------------------------------------------
-- Histórico: uma linha por prática. Só o dia, sem a hora. A preferência "historico": false desliga.
-- ---------------------------------------------------------------------------
create table public.praticas (
  -- Criado pelo app: a prática feita sem internet é enviada depois, e repetir o envio não duplica.
  id uuid primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('sequencia', 'pronta', 'compartilhada', 'postura')),
  -- O que foi praticado, para fazer de novo. Sem chave estrangeira: pode ter sido excluído depois.
  alvo text not null check (char_length(alvo) between 1 and 100),
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  -- O dia no calendário da pessoa.
  dia date not null,
  segundos integer not null check (segundos between 1 and 86400),
  posturas integer not null check (posturas between 1 and 200),
  criado_em timestamptz not null default now()
);
create index praticas_usuario_idx on public.praticas (usuario_id, dia desc);

alter table public.praticas enable row level security;
revoke all on public.praticas from anon, authenticated;
grant select, delete on public.praticas to authenticated;
grant insert (id, usuario_id, tipo, alvo, nome, dia, segundos, posturas) on public.praticas to authenticated;
create policy "praticas: dono lê" on public.praticas
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "praticas: dono registra" on public.praticas
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "praticas: dono apaga" on public.praticas
  for delete to authenticated using (usuario_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Perfil público: o que cada pessoa escolhe mostrar. O papel é lido na hora, de public.perfis.
-- ---------------------------------------------------------------------------
create table public.perfis_publicos (
  -- Endereço do perfil. Não é o id da conta, que nunca aparece para os outros.
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null unique references auth.users (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  apresentacao text not null default '' check (char_length(apresentacao) <= 300),
  visivel boolean not null default true,
  -- Preenchido por um admin. A pessoa não tira.
  oculto_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.perfis_publicos enable row level security;
revoke all on public.perfis_publicos from anon, authenticated;
grant select on public.perfis_publicos to authenticated;
grant insert (usuario_id, nome, apresentacao, visivel) on public.perfis_publicos to authenticated;
grant update (nome, apresentacao, visivel) on public.perfis_publicos to authenticated;
-- Os perfis dos outros passam pela API, como service_role: ela esconde o que não é para mostrar.
create policy "perfis_publicos: dono lê" on public.perfis_publicos
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "perfis_publicos: dono cria" on public.perfis_publicos
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "perfis_publicos: dono altera" on public.perfis_publicos
  for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create trigger perfis_publicos_atualizado_em
  before update on public.perfis_publicos
  for each row execute function public.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- Link de uma sequência: quem tem o código e uma conta vê. Desligar apaga o código.
-- ---------------------------------------------------------------------------
create table public.links_sequencia (
  sequencia_id uuid primary key references public.sequencias (id) on delete cascade,
  codigo uuid not null unique default gen_random_uuid(),
  criado_em timestamptz not null default now()
);

alter table public.links_sequencia enable row level security;
revoke all on public.links_sequencia from anon, authenticated;
-- Só a API cria e apaga (ela confere o papel); o dono lê o próprio.
grant select on public.links_sequencia to authenticated;
create policy "links_sequencia: dono lê" on public.links_sequencia
  for select to authenticated using (
    exists (select 1 from public.sequencias s where s.id = sequencia_id and s.usuario_id = (select auth.uid())));

-- A cópia dos dados (LGPD) passa a incluir as três. O resto é igual ao da migration anterior.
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
        'aberta_por_link', exists (select 1 from public.links_sequencia l where l.sequencia_id = s.id),
        'criada_em', s.criado_em, 'atualizada_em', s.atualizado_em) order by s.criado_em)
      from public.sequencias s where s.usuario_id = u.id), '[]'::jsonb),
    'praticas', coalesce((
      select jsonb_agg(jsonb_build_object('nome', h.nome, 'dia', h.dia, 'segundos', h.segundos, 'posturas', h.posturas) order by h.dia, h.criado_em)
      from public.praticas h where h.usuario_id = u.id), '[]'::jsonb),
    'perfil_publico', (
      select jsonb_build_object('nome', q.nome, 'apresentacao', q.apresentacao, 'visivel', q.visivel, 'oculto_pelo_maluvya', q.oculto_em is not null)
      from public.perfis_publicos q where q.usuario_id = u.id),
    'favoritos', coalesce((
      select jsonb_agg(jsonb_build_object('postura', f.pose, 'sequencia_pronta', s.publicada ->> 'nome',
        'sequencia_pronta_id', f.pronta_id, 'marcado_em', f.criado_em) order by f.id)
      from public.favoritos f left join public.publicacoes s on s.id = f.pronta_id where f.usuario_id = u.id), '[]'::jsonb),
    'publicacoes', coalesce((
      select jsonb_agg(jsonb_build_object('nome', s.nome, 'descricao', s.descricao, 'itens', s.itens, 'descanso', s.descanso,
        'assinada_por', s.autor_nome, 'status', s.status, 'mensagem', s.mensagem, 'enviada_em', s.enviada_em) order by s.enviada_em)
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
