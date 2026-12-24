-- Sequências: dono, limites, exclusão em cascata e exportação. Rodar: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select id::uuid, email, now(),
  '{"nome": "Teste", "maior_de_idade": true, "termos_versao": "2026-12-24", "privacidade_versao": "2026-12-24"}'
from (values
  ('c1111111-1111-1111-1111-111111111111', 'seq1@example.com'),
  ('c2222222-2222-2222-2222-222222222222', 'seq2@example.com')
) as c (id, email);

set local role anon;
select throws_ok($$select * from public.sequencias$$, '42501', null, 'anon não lê sequências');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "c1111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select lives_ok($$insert into public.sequencias (id, usuario_id, nome, itens, descanso)
  values ('d1111111-1111-1111-1111-111111111111', 'c1111111-1111-1111-1111-111111111111', 'Pernas', '[{"pose": "gato", "duracao": 30}]', 10)$$, 'o dono cria');
select throws_ok($$insert into public.sequencias (id, usuario_id, nome, itens)
  values (gen_random_uuid(), 'c2222222-2222-2222-2222-222222222222', 'X', '[{"pose": "gato"}]')$$, '42501', null, 'ninguém cria no nome de outra pessoa');
select throws_ok($$insert into public.sequencias (id, usuario_id, nome, itens)
  values (gen_random_uuid(), 'c1111111-1111-1111-1111-111111111111', '  ', '[{"pose": "gato"}]')$$, '23514', null, 'nome vazio não entra');
select throws_ok($$insert into public.sequencias (id, usuario_id, nome, itens)
  values (gen_random_uuid(), 'c1111111-1111-1111-1111-111111111111', 'X', '[]')$$, '23514', null, 'sequência sem postura não entra');
select throws_ok($$insert into public.sequencias (id, usuario_id, nome, itens)
  values (gen_random_uuid(), 'c1111111-1111-1111-1111-111111111111', 'X', '{"pose": "gato"}')$$, '23514', null, 'itens precisa ser lista');
select throws_ok($$insert into public.sequencias (id, usuario_id, nome, itens)
  select gen_random_uuid(), 'c1111111-1111-1111-1111-111111111111', 'X', jsonb_agg(n) from generate_series(1, 201) n$$, '23514', null, 'mais de 200 posturas não entra');
select throws_ok($$insert into public.sequencias (id, usuario_id, nome, itens, descanso)
  values (gen_random_uuid(), 'c1111111-1111-1111-1111-111111111111', 'X', '[{"pose": "gato"}]', 0)$$, '23514', null, 'descanso fora do limite não entra');
select throws_ok($$update public.sequencias set usuario_id = 'c2222222-2222-2222-2222-222222222222'$$, '42501', null, 'o dono não passa a sequência para outra pessoa');
select lives_ok($$update public.sequencias set nome = 'Pernas e quadril'$$, 'o dono altera');
select is(public.exportar_dados() #>> '{sequencias,0,nome}', 'Pernas e quadril', 'a cópia dos dados inclui as sequências');
select is(jsonb_array_length(public.exportar_dados() -> 'consentimentos'), 2, 'a cópia continua com o resto');

set local request.jwt.claims = '{"sub": "c2222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select is_empty($$select * from public.sequencias$$, 'outra pessoa não vê');
select is_empty($$update public.sequencias set nome = 'invadida' returning id$$, 'outra pessoa não altera');
select is_empty($$delete from public.sequencias returning id$$, 'outra pessoa não apaga');
select is(jsonb_array_length(public.exportar_dados() -> 'sequencias'), 0, 'a cópia de outra pessoa não traz a sequência');
reset role;

select is((select nome from public.sequencias where id = 'd1111111-1111-1111-1111-111111111111'), 'Pernas e quadril', 'a sequência segue intacta');
delete from auth.users where id = 'c1111111-1111-1111-1111-111111111111';
select is_empty($$select * from public.sequencias where id = 'd1111111-1111-1111-1111-111111111111'$$, 'excluir a conta apaga as sequências');

select * from finish();
rollback;
