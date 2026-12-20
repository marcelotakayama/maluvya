-- Contas do Maluvya: perfil e consentimentos.
-- A conta é opcional: a biblioteca não depende de nada daqui.
-- Regras: RLS em toda tabela, dono = auth.uid(), FK em cascata para que
-- excluir o usuário em auth.users apague todos os dados dele.

-- ---------------------------------------------------------------------------
-- perfis
-- ---------------------------------------------------------------------------
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null
    check (char_length(btrim(nome)) between 1 and 80),
  -- Foto de perfil fica para depois: coluna reservada, sem tela.
  foto_path text
    check (foto_path is null or char_length(foto_path) <= 200),
  -- Formato validado no app por Zod; aqui só a forma mínima e um teto de tamanho.
  preferencias jsonb not null default '{"versao": 1}'::jsonb
    check (
      jsonb_typeof(preferencias) = 'object'
      and jsonb_typeof(preferencias -> 'versao') = 'number'
      and pg_column_size(preferencias) <= 4096
    ),
  -- Quando a pessoa declarou ter 18 anos ou mais (não guardamos a data de nascimento).
  maior_de_idade_em timestamptz not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.perfis is 'Um perfil por usuário; criado pelo trigger de cadastro.';

alter table public.perfis enable row level security;

-- ---------------------------------------------------------------------------
-- consentimentos (histórico de aceite de Termos e Privacidade, com versão)
-- ---------------------------------------------------------------------------
create table public.consentimentos (
  id bigint generated always as identity primary key,
  usuario_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  documento text not null check (documento in ('termos', 'privacidade')),
  versao text not null check (versao ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  aceito_em timestamptz not null default now(),
  unique (usuario_id, documento, versao)
);

create index consentimentos_usuario_idx on public.consentimentos (usuario_id);

comment on table public.consentimentos is 'Aceites de Termos e Privacidade; só se acrescenta, nunca se altera.';

alter table public.consentimentos enable row level security;

-- ---------------------------------------------------------------------------
-- Permissões: nada para anon; authenticated só o que a tela precisa.
-- Colunas fora da lista (id, maior_de_idade_em, datas) não podem ser alteradas.
-- ---------------------------------------------------------------------------
revoke all on public.perfis from anon, authenticated;
revoke all on public.consentimentos from anon, authenticated;

grant select on public.perfis to authenticated;
grant update (nome, preferencias, foto_path) on public.perfis to authenticated;

grant select on public.consentimentos to authenticated;
grant insert (documento, versao) on public.consentimentos to authenticated;

create policy "perfis: dono lê"
  on public.perfis for select to authenticated
  using ((select auth.uid()) = id);

create policy "perfis: dono altera"
  on public.perfis for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "consentimentos: dono lê"
  on public.consentimentos for select to authenticated
  using ((select auth.uid()) = usuario_id);

create policy "consentimentos: dono aceita nova versão"
  on public.consentimentos for insert to authenticated
  with check ((select auth.uid()) = usuario_id);

-- ---------------------------------------------------------------------------
-- atualizado_em
-- ---------------------------------------------------------------------------
create function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger perfis_atualizado_em
  before update on public.perfis
  for each row execute function public.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- Cadastro: cria o perfil e registra os consentimentos a partir do
-- raw_user_meta_data. Sem nome, sem 18+ ou sem os aceites, o cadastro inteiro
-- falha (a regra vale mesmo se alguém chamar a API do Auth direto).
--   nome: text
--   maior_de_idade: true
--   termos_versao, privacidade_versao: 'AAAA-MM-DD'
-- ---------------------------------------------------------------------------
create function public.criar_perfil_no_cadastro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_nome text := btrim(coalesce(meta ->> 'nome', ''));
begin
  if char_length(v_nome) not between 1 and 80 then
    raise exception 'cadastro_sem_nome' using errcode = '22023';
  end if;
  if coalesce(meta -> 'maior_de_idade', 'false'::jsonb) <> 'true'::jsonb then
    raise exception 'cadastro_sem_maioridade' using errcode = '22023';
  end if;
  if coalesce(meta ->> 'termos_versao', '') = ''
     or coalesce(meta ->> 'privacidade_versao', '') = '' then
    raise exception 'cadastro_sem_consentimento' using errcode = '22023';
  end if;

  insert into public.perfis (id, nome, maior_de_idade_em)
  values (new.id, v_nome, now());

  insert into public.consentimentos (usuario_id, documento, versao)
  values
    (new.id, 'termos', meta ->> 'termos_versao'),
    (new.id, 'privacidade', meta ->> 'privacidade_versao');

  return new;
end;
$$;

create trigger criar_perfil_no_cadastro
  after insert on auth.users
  for each row execute function public.criar_perfil_no_cadastro();

-- Funções de trigger não são RPC: ninguém chama direto.
revoke execute on function public.tocar_atualizado_em() from public, anon, authenticated;
revoke execute on function public.criar_perfil_no_cadastro() from public, anon, authenticated;
