-- Anotações nas posturas, "esta prática ajudou?" e idioma dos e-mails.

-- ---------------------------------------------------------------------------
-- Anotações: uma por postura, só para quem escreveu.
-- ---------------------------------------------------------------------------
create table public.anotacoes (
  usuario_id uuid not null references auth.users (id) on delete cascade,
  pose text not null check (char_length(pose) <= 100 and pose ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  texto text not null check (char_length(btrim(texto)) between 1 and 500),
  atualizado_em timestamptz not null default now(),
  primary key (usuario_id, pose)
);

alter table public.anotacoes enable row level security;
revoke all on public.anotacoes from anon, authenticated;
grant select, delete, insert (usuario_id, pose, texto), update (texto) on public.anotacoes to authenticated;
create policy "anotacoes: dono lê" on public.anotacoes
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "anotacoes: dono escreve" on public.anotacoes
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "anotacoes: dono altera" on public.anotacoes
  for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "anotacoes: dono apaga" on public.anotacoes
  for delete to authenticated using (usuario_id = (select auth.uid()));
create trigger anotacoes_atualizado_em
  before update on public.anotacoes
  for each row execute function public.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- A prática ajudou? Resposta opcional; null = não respondeu.
-- ---------------------------------------------------------------------------
alter table public.praticas add column ajudou text check (ajudou in ('sim', 'um_pouco', 'nao'));
grant insert (ajudou), update (ajudou) on public.praticas to authenticated;
create policy "praticas: dono avalia" on public.praticas
  for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-- Resumo para o painel, dos últimos 90 dias. Só somas: nunca quem respondeu, nem o nome de sequência pessoal.
-- Uma postura ou sequência pronta só aparece com respostas de pelo menos 3 pessoas.
create function public.resumo_avaliacoes()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with r as (
    select usuario_id, tipo, alvo, ajudou from public.praticas
    where ajudou is not null and dia >= current_date - 90
  ), itens as (
    select r.tipo, r.alvo, max(p.publicada ->> 'nome') as nome,
      count(*) filter (where r.ajudou = 'sim')::int as sim,
      count(*) filter (where r.ajudou = 'um_pouco')::int as um_pouco,
      count(*) filter (where r.ajudou = 'nao')::int as nao
    from r left join public.publicacoes p on r.tipo = 'pronta' and p.id::text = r.alvo
    where r.tipo = 'postura' or (r.tipo = 'pronta' and p.publicada is not null)
    group by r.tipo, r.alvo
    having count(distinct r.usuario_id) >= 3
    order by count(*) filter (where r.ajudou = 'nao')::numeric / count(*) desc, count(*) desc, r.alvo
    limit 20
  )
  select jsonb_build_object(
    'sim', (select count(*) from r where ajudou = 'sim'),
    'um_pouco', (select count(*) from r where ajudou = 'um_pouco'),
    'nao', (select count(*) from r where ajudou = 'nao'),
    'itens', coalesce((select jsonb_agg(to_jsonb(i)) from itens i), '[]'::jsonb));
$$;
revoke execute on function public.resumo_avaliacoes() from public, anon, authenticated;
grant execute on function public.resumo_avaliacoes() to service_role;

-- ---------------------------------------------------------------------------
-- Idioma: os e-mails do Auth leem dos metadados da conta, que seguem a preferência.
-- ---------------------------------------------------------------------------
create function public.levar_idioma_ao_auth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.preferencias ->> 'idioma' in ('pt', 'en', 'es') then
    update auth.users
    set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('idioma', new.preferencias ->> 'idioma')
    where id = new.id;
  end if;
  return new;
end;
$$;
revoke execute on function public.levar_idioma_ao_auth() from public, anon, authenticated;
create trigger perfis_idioma
  after update of preferencias on public.perfis
  for each row
  when (new.preferencias ->> 'idioma' is distinct from old.preferencias ->> 'idioma')
  execute function public.levar_idioma_ao_auth();

-- A cópia dos dados (LGPD) passa a incluir as anotações e as respostas. O resto é igual ao da migration anterior.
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
      select jsonb_agg(jsonb_build_object('nome', h.nome, 'dia', h.dia, 'segundos', h.segundos, 'posturas', h.posturas, 'ajudou', h.ajudou) order by h.dia, h.criado_em)
      from public.praticas h where h.usuario_id = u.id), '[]'::jsonb),
    'anotacoes', coalesce((
      select jsonb_agg(jsonb_build_object('postura', n.pose, 'texto', n.texto, 'atualizada_em', n.atualizado_em) order by n.pose)
      from public.anotacoes n where n.usuario_id = u.id), '[]'::jsonb),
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
