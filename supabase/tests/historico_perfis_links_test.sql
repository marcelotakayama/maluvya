-- Histórico, perfil público e link de sequência: dono, formato, cascata e exportação. Rodar: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select id::uuid, email, now(),
  '{"nome": "Teste", "maior_de_idade": true, "termos_versao": "2026-12-24", "privacidade_versao": "2026-12-24"}'
from (values
  ('a7111111-1111-1111-1111-111111111111', 'hist1@example.com'),
  ('a7222222-2222-2222-2222-222222222222', 'hist2@example.com')
) as c (id, email);
insert into public.sequencias (id, usuario_id, nome, itens) values
  ('b7111111-1111-1111-1111-111111111111', 'a7111111-1111-1111-1111-111111111111', 'Aula', '[{"pose": "gato", "duracao": null}]');

set local role anon;
select throws_ok($$select * from public.praticas$$, '42501', null, 'anon não lê o histórico');
select throws_ok($$select * from public.perfis_publicos$$, '42501', null, 'nem os perfis');
select throws_ok($$select * from public.links_sequencia$$, '42501', null, 'nem os links');
reset role;

-- Histórico
set local role authenticated;
set local request.jwt.claims = '{"sub": "a7111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select lives_ok($$insert into public.praticas (id, usuario_id, tipo, alvo, nome, dia, segundos, posturas)
  values ('c7111111-1111-1111-1111-111111111111', 'a7111111-1111-1111-1111-111111111111', 'postura', 'gato', 'Gato', '2026-12-25', 60, 1)$$, 'o dono registra');
select throws_ok($$insert into public.praticas (id, usuario_id, tipo, alvo, nome, dia, segundos, posturas)
  values (gen_random_uuid(), 'a7222222-2222-2222-2222-222222222222', 'postura', 'gato', 'Gato', '2026-12-25', 60, 1)$$, '42501', null, 'ninguém registra por outra pessoa');
select throws_ok($$insert into public.praticas (id, usuario_id, tipo, alvo, nome, dia, segundos, posturas)
  values (gen_random_uuid(), 'a7111111-1111-1111-1111-111111111111', 'outra', 'gato', 'Gato', '2026-12-25', 60, 1)$$, '23514', null, 'tipo desconhecido não entra');
select throws_ok($$insert into public.praticas (id, usuario_id, tipo, alvo, nome, dia, segundos, posturas)
  values (gen_random_uuid(), 'a7111111-1111-1111-1111-111111111111', 'postura', 'gato', 'Gato', '2026-12-25', 0, 1)$$, '23514', null, 'prática sem tempo não entra');
select throws_ok($$update public.praticas set segundos = 1$$, '42501', null, 'prática não se altera');
select is(public.exportar_dados() #>> '{praticas,0,nome}', 'Gato', 'a cópia dos dados inclui o histórico');

-- Perfil público
select lives_ok($$insert into public.perfis_publicos (usuario_id, nome) values ('a7111111-1111-1111-1111-111111111111', 'Paula')$$, 'o dono cria o perfil');
select throws_ok($$insert into public.perfis_publicos (usuario_id, nome) values ('a7111111-1111-1111-1111-111111111111', 'Outra')$$, '23505', null, 'um por pessoa');
select throws_ok($$insert into public.perfis_publicos (usuario_id, nome) values ('a7222222-2222-2222-2222-222222222222', 'X')$$, '42501', null, 'ninguém cria o de outra pessoa');
select lives_ok($$update public.perfis_publicos set apresentacao = 'Dou aulas.'$$, 'o dono altera');
select throws_ok($$update public.perfis_publicos set apresentacao = repeat('x', 301)$$, '23514', null, 'apresentação até 300 caracteres');
select throws_ok($$update public.perfis_publicos set oculto_em = null$$, '42501', null, 'o dono não desfaz o que um admin ocultou');
select throws_ok($$update public.perfis_publicos set id = gen_random_uuid()$$, '42501', null, 'nem troca o endereço');
select throws_ok($$delete from public.perfis_publicos$$, '42501', null, 'nem apaga para sair do oculto');
select is(public.exportar_dados() #>> '{perfil_publico,nome}', 'Paula', 'a cópia dos dados inclui o perfil');

-- Link
select throws_ok($$insert into public.links_sequencia (sequencia_id) values ('b7111111-1111-1111-1111-111111111111')$$, '42501', null, 'só a API liga o link');
select throws_ok($$delete from public.links_sequencia$$, '42501', null, 'e só ela desliga');
reset role;
set local role service_role;
select lives_ok($$insert into public.links_sequencia (sequencia_id) values ('b7111111-1111-1111-1111-111111111111')$$, 'a service_role liga');
reset role;
set local role authenticated;
select isnt_empty($$select codigo from public.links_sequencia$$, 'o dono lê o próprio código');
select is(public.exportar_dados() #>> '{sequencias,0,aberta_por_link}', 'true', 'a cópia dos dados diz que há um link');

set local request.jwt.claims = '{"sub": "a7222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select is_empty($$select * from public.praticas$$, 'outra pessoa não vê o histórico');
select is_empty($$delete from public.praticas returning id$$, 'nem apaga');
select is_empty($$select * from public.perfis_publicos$$, 'nem lê o perfil direto da tabela');
select is_empty($$select * from public.links_sequencia$$, 'nem o código do link');
reset role;

delete from auth.users where id = 'a7111111-1111-1111-1111-111111111111';
select is_empty($$select 1 from public.praticas where usuario_id = 'a7111111-1111-1111-1111-111111111111'
  union all select 1 from public.perfis_publicos where usuario_id = 'a7111111-1111-1111-1111-111111111111'$$, 'excluir a conta apaga o histórico e o perfil');
select is_empty($$select * from public.links_sequencia where sequencia_id = 'b7111111-1111-1111-1111-111111111111'$$, 'e o link');

select * from finish();
rollback;
