-- Papéis de usuário (aluno, professor, admin). Rodar: npm run db:test
-- Tudo numa transação desfeita no fim: nenhum dado fica no banco.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('a1111111-1111-1111-1111-111111111111', 'adm@example.com',
   '{"nome": "Adm", "maior_de_idade": true, "termos_versao": "2026-12-20", "privacidade_versao": "2026-12-20"}'),
  ('a2222222-2222-2222-2222-222222222222', 'Aluna@Example.com',
   '{"nome": "Aluna", "papel": "admin", "maior_de_idade": true, "termos_versao": "2026-12-20", "privacidade_versao": "2026-12-20"}');
insert into auth.sessions (id, user_id) values (gen_random_uuid(), 'a2222222-2222-2222-2222-222222222222');

-- ---------------------------------------------------------------------------
-- Padrão e metadados
-- ---------------------------------------------------------------------------
select results_eq(
  $$select papel::text from public.perfis where id = 'a1111111-1111-1111-1111-111111111111'$$,
  array['aluno'], 'todo cadastro nasce aluno');
select results_eq(
  $$select papel::text from public.perfis where id = 'a2222222-2222-2222-2222-222222222222'$$,
  array['aluno'], 'papel vindo nos metadados do cadastro é ignorado');

-- ---------------------------------------------------------------------------
-- authenticated: lê o próprio papel, não muda, não chama as funções de admin
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "a2222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select results_eq($$select papel::text from public.perfis$$, array['aluno'], 'o dono lê o próprio papel');
select results_eq($$select public.papel_atual()::text$$, array['aluno'], 'papel_atual() devolve o papel de quem está logado');
select throws_ok($$update public.perfis set papel = 'admin'$$, '42501', null, 'o dono não muda o próprio papel');
select throws_ok(
  $$select public.trocar_papel(null, 'a2222222-2222-2222-2222-222222222222', 'admin')$$,
  '42501', null, 'authenticated não chama trocar_papel');
select throws_ok($$select * from public.listar_usuarios('', 10, 0)$$, '42501', null, 'authenticated não lista usuários');
select throws_ok($$select * from public.usuario_por_email('adm@example.com')$$, '42501', null, 'authenticated não busca por e-mail');
select throws_ok($$select * from public.trocas_papel$$, '42501', null, 'authenticated não lê o histórico');
reset role;

set local role anon;
select throws_ok($$select public.papel_atual()$$, '42501', null, 'anon não chama papel_atual');
reset role;

-- ---------------------------------------------------------------------------
-- service_role: troca, registra, derruba sessões
-- ---------------------------------------------------------------------------
set local role service_role;
select results_eq(
  $$select public.trocar_papel(null, 'a1111111-1111-1111-1111-111111111111', 'admin')::text$$,
  array['aluno'], 'o sistema promove e recebe o papel anterior');
select results_eq(
  $$select public.trocar_papel('a1111111-1111-1111-1111-111111111111', 'a2222222-2222-2222-2222-222222222222', 'professor')::text$$,
  array['aluno'], 'um usuário troca o papel de outro');
select results_eq(
  $$select papel::text from public.perfis where id = 'a2222222-2222-2222-2222-222222222222'$$,
  array['professor'], 'o papel novo fica gravado');
select results_eq(
  $$select de::text || '>' || para::text || ':' || coalesce(por::text, 'sistema') from public.trocas_papel where usuario_id in ('a1111111-1111-1111-1111-111111111111', 'a2222222-2222-2222-2222-222222222222') order by id$$,
  array['aluno>admin:sistema', 'aluno>professor:a1111111-1111-1111-1111-111111111111'],
  'cada troca fica no histórico, com quem trocou');
reset role;
select results_eq(
  $$select count(*) from auth.sessions where user_id = 'a2222222-2222-2222-2222-222222222222'$$,
  array[0::bigint], 'trocar o papel encerra as sessões do usuário');
set local role service_role;
select results_eq(
  $$select public.trocar_papel('a1111111-1111-1111-1111-111111111111', 'a2222222-2222-2222-2222-222222222222', 'professor')::text$$,
  array['professor'], 'trocar para o mesmo papel não muda nada');
select results_eq($$select count(*) from public.trocas_papel where usuario_id in ('a1111111-1111-1111-1111-111111111111', 'a2222222-2222-2222-2222-222222222222')$$, array[2::bigint], 'e não registra troca');
select throws_ok(
  $$select public.trocar_papel('a1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 'aluno')$$,
  '22023', 'proprio_papel', 'ninguém troca o próprio papel');
select ok(
  public.trocar_papel(null, gen_random_uuid(), 'admin') is null,
  'usuário inexistente devolve null');
select results_eq(
  $$select email from public.listar_usuarios('ALUNA@EX', 10, 0)$$,
  array['Aluna@Example.com'], 'a busca ignora maiúsculas');
select results_eq(
  $$select papel::text from public.usuario_por_email(' ALUNA@example.com ')$$,
  array['professor'], 'busca exata por e-mail, sem diferença de maiúsculas');
select results_eq(
  $$select count(*) from public.listar_usuarios('', 1, 0)$$,
  array[1::bigint], 'a listagem respeita o limite');
select results_eq(
  $q$select confirmado from public.listar_usuarios('adm@example.com', 10, 0)$q$,
  array[false], 'a listagem diz se a conta confirmou o e-mail');
reset role;

-- Resumo: as duas contas do teste não confirmaram o e-mail; confirma uma e compara a diferença.
create temp table antes as select * from public.resumo_usuarios();
grant select on antes to service_role;
update auth.users set email_confirmed_at = now() where id = 'a2222222-2222-2222-2222-222222222222';
set local role service_role;
select results_eq(
  $q$select r.total - a.total, r.professores - a.professores, r.novos_7_dias - a.novos_7_dias, a.pendentes - r.pendentes
     from public.resumo_usuarios() r, antes a$q$,
  $q$values (1::bigint, 1::bigint, 1::bigint, 1::bigint)$q$,
  'o resumo conta só confirmadas, por papel e na semana, e as pendentes à parte');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "a2222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select throws_ok($q$select * from public.resumo_usuarios()$q$, '42501', null, 'authenticated não vê o resumo');
reset role;
set local role anon;
select throws_ok($q$select * from public.resumo_usuarios()$q$, '42501', null, 'anon não vê o resumo');
select throws_ok($q$select * from public.listar_usuarios('', 1, 0)$q$, '42501', null, 'anon não lista usuários');
reset role;

select * from finish();
rollback;
