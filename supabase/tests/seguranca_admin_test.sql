-- Registro de ações dos admins e remoção das duas etapas. Rodar: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
values ('d1111111-1111-1111-1111-111111111111', 'regadm@example.com', now(),
  '{"nome": "Adm", "maior_de_idade": true, "termos_versao": "2026-12-24", "privacidade_versao": "2026-12-24"}');

set local role service_role;
insert into public.acoes_admin (admin_id, acao, alvo_id, em) values
  ('d1111111-1111-1111-1111-111111111111', 'chamado_aberto', 'd2222222-2222-2222-2222-222222222222', now()),
  ('d1111111-1111-1111-1111-111111111111', 'chamado_antigo', 'd2222222-2222-2222-2222-222222222222', now() - interval '13 months');
select throws_ok('update public.acoes_admin set acao = ''x''', '42501', null, 'nem a service role altera o registro');
select throws_ok('delete from public.acoes_admin', '42501', null, 'nem a service role apaga o registro');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "d1111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select throws_ok('select * from public.acoes_admin', '42501', null, 'o registro não é lido direto, nem pelo próprio admin');
select throws_ok('insert into public.acoes_admin (acao, alvo_id) values (''x'', gen_random_uuid())', '42501', null, 'ninguém forja um registro');
select throws_ok('select public.remover_duas_etapas(''regadm@example.com'')', '42501', null, 'ninguém tira as duas etapas pelo banco');
select is(jsonb_array_length(public.exportar_dados() -> 'acoes_de_admin'), 2, 'a cópia dos dados traz as ações do admin');
reset role;

select public.limpar_expirados();
select results_eq('select acao from public.acoes_admin where admin_id = ''d1111111-1111-1111-1111-111111111111''',
  array['chamado_aberto'], 'a limpeza tira o que passou de 1 ano');

insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at)
  values (gen_random_uuid(), 'd1111111-1111-1111-1111-111111111111', 'totp', 'verified', now(), now());
select ok(public.remover_duas_etapas(' RegAdm@example.com '), 'acha a conta sem ligar para maiúsculas e espaços');
select is_empty('select 1 from auth.mfa_factors where user_id = ''d1111111-1111-1111-1111-111111111111''', 'o autenticador some');
select ok(not public.remover_duas_etapas('ninguem@example.com'), 'conta inexistente devolve false');

delete from auth.users where id = 'd1111111-1111-1111-1111-111111111111';
select is((select count(*)::int from public.acoes_admin where alvo_id = 'd2222222-2222-2222-2222-222222222222' and admin_id is null), 1,
  'excluir o admin mantém o registro, sem o nome dele');

select * from finish();
rollback;
