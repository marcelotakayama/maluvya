-- Correções da auditoria. Rodar: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email, raw_user_meta_data)
select id::uuid, email, '{"nome": "Teste", "maior_de_idade": true, "termos_versao": "2026-12-20", "privacidade_versao": "2026-12-20"}'::jsonb
from (values ('b1111111-1111-1111-1111-111111111111', 'adm1@example.com'), ('b2222222-2222-2222-2222-222222222222', 'adm2@example.com')) v (id, email);

set local role service_role;
select public.trocar_papel(null, 'b1111111-1111-1111-1111-111111111111', 'admin');
reset role;
select ok(exists (
  select 1 from pg_locks where locktype = 'advisory' and pid = pg_backend_pid()
    and ((classid::bigint << 32) | objid::bigint) = hashtextextended('maluvya:admins', 0)),
  'a troca de papel usa a mesma trava da exclusão de conta');
update public.perfis set papel = 'aluno' where papel = 'admin' and id <> 'b1111111-1111-1111-1111-111111111111';
set local role service_role;
select public.trocar_papel('b1111111-1111-1111-1111-111111111111', 'b2222222-2222-2222-2222-222222222222', 'admin');
-- Um rebaixa o outro: o segundo pedido, que esperava na trava, já não é de um admin.
select public.trocar_papel('b1111111-1111-1111-1111-111111111111', 'b2222222-2222-2222-2222-222222222222', 'aluno');
select throws_ok(
  $$select public.trocar_papel('b2222222-2222-2222-2222-222222222222', 'b1111111-1111-1111-1111-111111111111', 'aluno')$$,
  'P0001', 'sem_permissao', 'quem deixou de ser admin não troca papel');
select throws_ok(
  $$select public.trocar_papel(null, 'b1111111-1111-1111-1111-111111111111', 'aluno')$$,
  'P0001', 'ultimo_admin', 'o último admin não é rebaixado');
reset role;

delete from auth.users where id = 'b1111111-1111-1111-1111-111111111111';
select results_eq(
  $$select por, pelo_sistema from public.trocas_papel where usuario_id = 'b2222222-2222-2222-2222-222222222222' order by id$$,
  $$values (null::uuid, false), (null::uuid, false)$$,
  'troca feita por admin que excluiu a conta não vira troca do sistema');

-- Data API: toda chamada passa por esta função antes.
select ok(exists (
  select 1 from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
  where r.rolname = 'authenticator' and 'pgrst.db_pre_request=public.recusar_data_api' = any (s.setconfig)),
  'a Data API chama recusar_data_api antes de cada pedido');
set local role authenticated;
select throws_ok('select public.recusar_data_api()', '42501', 'desativada', 'authenticated é recusado');
reset role;
set local role anon;
select throws_ok('select public.recusar_data_api()', '42501', 'desativada', 'anon é recusado');
select throws_ok($$select nextval('public.publicacoes_versao_seq')$$, '42501', null, 'anon não mexe na numeração das versões');
reset role;
set local role service_role;
select throws_ok('select public.recusar_data_api()', '42501', 'desativada', 'service_role também');
select lives_ok($$insert into public.publicacoes (id, autor_id, autor_nome, nome, descricao, itens, status)
  values ('b3333333-3333-3333-3333-333333333333', 'b2222222-2222-2222-2222-222222222222', 'Assinatura', 'Nome', 'Descrição longa', '[{"pose": "gato"}]', 'em_analise')$$,
  'a API numera as versões');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "b2222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select is(public.exportar_dados() -> 'publicacoes' -> 0 ->> 'assinada_por', 'Assinatura', 'a cópia dos dados diz com que nome foi assinada');
reset role;

select * from finish();
rollback;
