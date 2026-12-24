-- Exclusão, exportação e limpeza das contas. Rodar: npm run db:test
-- Tudo numa transação desfeita no fim: nenhum dado fica no banco.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- Só os admins deste teste contam (a transação é desfeita).
update public.perfis set papel = 'aluno' where papel = 'admin';

insert into auth.users (id, email, email_confirmed_at, created_at, raw_user_meta_data)
select id::uuid, email, confirmado, criado,
  '{"nome": "Teste", "maior_de_idade": true, "termos_versao": "2026-12-20", "privacidade_versao": "2026-12-20"}'
from (values
  ('b1111111-1111-1111-1111-111111111111', 'adm1@example.com', now(), now()),
  ('b2222222-2222-2222-2222-222222222222', 'adm2@example.com', now(), now()),
  ('b3333333-3333-3333-3333-333333333333', 'pendente-velha@example.com', null, now() - interval '8 days'),
  ('b4444444-4444-4444-4444-444444444444', 'pendente-nova@example.com', null, now() - interval '6 days'),
  ('b5555555-5555-5555-5555-555555555555', 'antiga@example.com', now(), now() - interval '400 days')
) as c (id, email, confirmado, criado);
insert into auth.sessions (id, user_id, created_at) values (gen_random_uuid(), 'b2222222-2222-2222-2222-222222222222', now());

-- Permissões
set local role anon;
select throws_ok($$select public.excluir_conta('b1111111-1111-1111-1111-111111111111')$$, '42501', null, 'anon não exclui contas');
select throws_ok($$select public.exportar_dados()$$, '42501', null, 'anon não exporta dados');
select throws_ok($$select public.limpar_expirados()$$, '42501', null, 'anon não roda a limpeza');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "b2222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select throws_ok($$select public.excluir_conta('b2222222-2222-2222-2222-222222222222')$$, '42501', null, 'authenticated não exclui direto, nem a própria conta');
select throws_ok($$select public.limpar_expirados()$$, '42501', null, 'authenticated não roda a limpeza');

-- Exportação: só os dados de quem está logado
select is(public.exportar_dados() #>> '{conta,email}', 'adm2@example.com', 'exporta a conta de quem está logado');
select is(jsonb_array_length(public.exportar_dados() -> 'consentimentos'), 2, 'exporta os consentimentos');
select is(jsonb_array_length(public.exportar_dados() -> 'sessoes'), 1, 'exporta as sessões');
select ok(public.exportar_dados()::text !~* 'password|senha|token', 'a exportação não traz senha nem token');
set local request.jwt.claims = '{"sub": "b9999999-9999-9999-9999-999999999999", "role": "authenticated"}';
select ok(public.exportar_dados() is null, 'usuário inexistente não exporta nada');
reset role;

-- Exclusão
set local role service_role;
select lives_ok($$select public.trocar_papel(null, 'b1111111-1111-1111-1111-111111111111', 'admin'), public.trocar_papel(null, 'b2222222-2222-2222-2222-222222222222', 'admin')$$, 'dois admins');
select is(public.excluir_conta('b2222222-2222-2222-2222-222222222222'), 'excluida', 'com outro admin, um admin pode excluir a conta');
select is(public.excluir_conta('b1111111-1111-1111-1111-111111111111'), 'ultimo_admin', 'o último admin não exclui a conta');
select is(public.excluir_conta('b2222222-2222-2222-2222-222222222222'), 'inexistente', 'excluir de novo: inexistente');
reset role;
select is_empty($$select 1 from public.perfis where id = 'b2222222-2222-2222-2222-222222222222'$$, 'o perfil some');
select is_empty($$select 1 from auth.sessions where user_id = 'b2222222-2222-2222-2222-222222222222'$$, 'as sessões somem');

-- Limpeza
insert into public.limites_auth (chave, criado_em) values (repeat('d', 64), now() - interval '2 days'), (repeat('e', 64), now());
select public.limpar_expirados();
select results_eq(
  $$select email::text from auth.users where id in ('b3333333-3333-3333-3333-333333333333', 'b4444444-4444-4444-4444-444444444444', 'b5555555-5555-5555-5555-555555555555') order by email$$,
  array['antiga@example.com', 'pendente-nova@example.com'],
  'só sai o cadastro sem confirmação há mais de 7 dias');
select is((select count(*)::int from public.limites_auth where chave = repeat('d', 64)), 0, 'tentativa velha sai');
select is((select count(*)::int from public.limites_auth where chave = repeat('e', 64)), 1, 'tentativa recente fica');
select is((select count(*)::int from cron.job where jobname = 'maluvya-limpar-expirados' and active), 1, 'a limpeza está agendada');

select * from finish();
rollback;
