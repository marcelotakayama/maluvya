-- Sequências prontas: publicadas por admins (na hora) e por professores (depois da aprovação).
-- As colunas de trabalho (nome, itens...) são a versão mais recente enviada; `publicada` é a
-- cópia que está no ar. Assim, editar ou ter uma nova versão rejeitada não tira a atual do ar,
-- e nada que um professor escreve aparece para os outros sem um admin aprovar.
create table public.publicacoes (
  id uuid primary key,
  -- Professor que assina; null = sequência oficial do Maluvya, de qualquer admin.
  autor_id uuid references auth.users (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  descricao text not null check (char_length(btrim(descricao)) between 10 and 500),
  itens jsonb not null,
  descanso integer check (descanso between 5 and 1800),
  status text not null check (status in ('em_analise', 'publicada', 'rejeitada', 'retirada')),
  -- Sobe a cada envio: o admin decide sobre a versão que leu, nunca sobre uma mais nova.
  versao integer not null default 1,
  -- O que o admin escreveu ao rejeitar ou retirar.
  mensagem text check (char_length(mensagem) <= 1000),
  publicada jsonb,
  publicada_em timestamptz,
  enviada_em timestamptz not null default now(),
  revisada_por uuid references auth.users (id) on delete set null,
  revisada_em timestamptz,
  constraint publicacoes_itens_lista check (
    case when jsonb_typeof(itens) = 'array' then jsonb_array_length(itens) between 1 and 200 else false end
  ),
  constraint publicacoes_no_ar check (status <> 'publicada' or publicada is not null)
);
create index publicacoes_autor_idx on public.publicacoes (autor_id);
create index publicacoes_status_idx on public.publicacoes (status, enviada_em);

-- Só a service role (a API): um grant para `authenticated` deixaria um professor se publicar
-- sozinho falando direto com o banco, ou qualquer pessoa ler o que ainda está em análise.
alter table public.publicacoes enable row level security;
revoke all on public.publicacoes from anon, authenticated;
grant select, insert, update, delete on public.publicacoes to service_role;
