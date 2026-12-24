-- Favoritos: posturas da biblioteca e sequências prontas que cada pessoa marcou.
-- Uma linha guarda uma coisa ou a outra. A postura é só o slug: o catálogo vive no app.
create table public.favoritos (
  -- Dá a ordem em que foram marcados.
  id bigint generated always as identity primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  pose text check (char_length(pose) <= 100 and pose ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- Excluída de vez, sai dos favoritos. Só tirada do ar, continua aqui: se voltar, reaparece.
  pronta_id uuid references public.publicacoes (id) on delete cascade,
  criado_em timestamptz not null default now(),
  constraint favoritos_um_alvo check (num_nonnulls(pose, pronta_id) = 1),
  unique (usuario_id, pose),
  unique (usuario_id, pronta_id)
);
create index favoritos_pronta_idx on public.favoritos (pronta_id);

alter table public.favoritos enable row level security;
revoke all on public.favoritos from anon, authenticated;
grant select, delete on public.favoritos to authenticated;
grant insert (usuario_id, pose, pronta_id) on public.favoritos to authenticated;

create policy "favoritos: dono lê" on public.favoritos
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "favoritos: dono marca" on public.favoritos
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "favoritos: dono desmarca" on public.favoritos
  for delete to authenticated using (usuario_id = (select auth.uid()));

-- A cópia dos dados (LGPD) passa a incluir os favoritos. O resto é igual ao da migration anterior.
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
    'favoritos', coalesce((
      select jsonb_agg(jsonb_build_object('postura', f.pose, 'sequencia_pronta', s.publicada ->> 'nome',
        'sequencia_pronta_id', f.pronta_id, 'marcado_em', f.criado_em) order by f.id)
      from public.favoritos f left join public.publicacoes s on s.id = f.pronta_id where f.usuario_id = u.id), '[]'::jsonb),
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
