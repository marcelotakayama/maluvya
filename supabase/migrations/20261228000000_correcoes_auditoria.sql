-- Correções da auditoria de segurança.

-- ---------------------------------------------------------------------------
-- Papéis: o sistema nunca fica sem admin, nem com duas trocas ao mesmo tempo.
-- Mesma trava de excluir_conta: quem saiu ou deixou de ser admin enquanto esperava não troca nada.
-- ---------------------------------------------------------------------------
-- `por` fica nulo quando o admin exclui a conta; sem esta coluna, a troca dele pareceria do sistema.
alter table public.trocas_papel add column pelo_sistema boolean not null default false;
update public.trocas_papel set pelo_sistema = true where por is null;
comment on column public.trocas_papel.pelo_sistema is 'true = linha de comando. false com `por` nulo = admin que já excluiu a conta.';

create or replace function public.trocar_papel(p_por uuid, p_alvo uuid, p_papel public.papel)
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

  perform pg_advisory_xact_lock(hashtextextended('maluvya:admins', 0));
  if p_por is not null and not exists (select 1 from public.perfis where id = p_por and papel = 'admin') then
    raise exception 'sem_permissao' using errcode = 'P0001';
  end if;

  select papel into v_anterior from public.perfis where id = p_alvo for update;
  if not found then
    return null;
  end if;
  if v_anterior = p_papel then
    return v_anterior;
  end if;
  if v_anterior = 'admin' and not exists (select 1 from public.perfis where papel = 'admin' and id <> p_alvo) then
    raise exception 'ultimo_admin' using errcode = 'P0001';
  end if;

  update public.perfis set papel = p_papel where id = p_alvo;
  insert into public.trocas_papel (usuario_id, de, para, por, pelo_sistema)
  values (p_alvo, v_anterior, p_papel, p_por, p_por is null);
  -- Encerra as sessões: os tokens de renovação deixam de valer.
  delete from auth.sessions where user_id = p_alvo;

  return v_anterior;
end;
$$;

-- ---------------------------------------------------------------------------
-- Publicações: a versão nunca se repete e a assinatura é a que o admin aprovou.
-- ---------------------------------------------------------------------------
-- Uma numeração só para todas: apagar e recriar com o mesmo id não volta à versão 1, e a decisão de
-- um admin sobre o que ele leu não serve para o conteúdo novo.
create sequence public.publicacoes_versao_seq as integer;
select setval('public.publicacoes_versao_seq', (select coalesce(max(versao), 0) + 1 from public.publicacoes), false);
alter table public.publicacoes alter column versao set default nextval('public.publicacoes_versao_seq');
alter sequence public.publicacoes_versao_seq owned by public.publicacoes.versao;
revoke all on sequence public.publicacoes_versao_seq from anon, authenticated;
grant usage on sequence public.publicacoes_versao_seq to service_role;

-- Nome do professor na hora do envio; null = oficial. A cópia no ar guarda o dela em publicada.autor.
alter table public.publicacoes add column autor_nome text check (char_length(autor_nome) between 1 and 80);
update public.publicacoes p set
  autor_nome = a.nome,
  publicada = p.publicada || jsonb_build_object('autor', a.nome)
from public.perfis a where a.id = p.autor_id;

-- A cópia dos dados (LGPD) passa a dizer com que nome cada uma foi assinada. O resto é igual.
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

-- ---------------------------------------------------------------------------
-- Arquivos: o endereço de envio continua valendo por um tempo depois que a linha some. O caminho fica
-- na fila até ele vencer e é apagado de novo no fim.
-- ---------------------------------------------------------------------------
alter table public.arquivos_a_apagar add column apagado_em timestamptz;

-- ---------------------------------------------------------------------------
-- Data API fechada. O app só fala com a API do Maluvya, que usa o Postgres direto. Por aqui, quem tem
-- conta passaria por cima dos limites e veria o que a API esconde (ex.: chamado marcado como spam).
-- ---------------------------------------------------------------------------
create function public.recusar_data_api()
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'desativada' using errcode = '42501';
end;
$$;
revoke execute on function public.recusar_data_api() from public;
grant execute on function public.recusar_data_api() to anon, authenticated, service_role;
alter role authenticator set pgrst.db_pre_request = 'public.recusar_data_api';
notify pgrst, 'reload config';
