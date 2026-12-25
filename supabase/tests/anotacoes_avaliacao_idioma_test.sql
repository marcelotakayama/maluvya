-- Anotações, "esta prática ajudou?" e idioma dos e-mails. Rodar: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select id::uuid, email, now(),
  '{"nome": "Teste", "maior_de_idade": true, "termos_versao": "2026-12-24", "privacidade_versao": "2026-12-24", "idioma": "pt"}'
from (values
  ('a8111111-1111-1111-1111-111111111111', 'anot1@example.com'),
  ('a8222222-2222-2222-2222-222222222222', 'anot2@example.com')
) as c (id, email);

set local role anon;
select throws_ok($$select * from public.anotacoes$$, '42501', null, 'anon não lê anotações');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "a8111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select lives_ok($$insert into public.anotacoes (usuario_id, pose, texto) values ('a8111111-1111-1111-1111-111111111111', 'gato', 'Usar bloco.')$$, 'o dono anota');
select throws_ok($$insert into public.anotacoes (usuario_id, pose, texto) values ('a8111111-1111-1111-1111-111111111111', 'gato', 'Outra.')$$, '23505', null, 'uma por postura');
select throws_ok($$insert into public.anotacoes (usuario_id, pose, texto) values ('a8111111-1111-1111-1111-111111111111', 'arco', ' ')$$, '23514', null, 'vazia não entra');
select throws_ok($$insert into public.anotacoes (usuario_id, pose, texto) values ('a8111111-1111-1111-1111-111111111111', 'Não é slug', 'x')$$, '23514', null, 'postura fora do formato não entra');
select throws_ok($$insert into public.anotacoes (usuario_id, pose, texto) values ('a8222222-2222-2222-2222-222222222222', 'gato', 'x')$$, '42501', null, 'ninguém anota por outra pessoa');
select lives_ok($$update public.anotacoes set texto = 'Sem bloco.' where pose = 'gato'$$, 'o dono altera');
select throws_ok($$update public.anotacoes set usuario_id = 'a8222222-2222-2222-2222-222222222222'$$, '42501', null, 'mas não passa para outra pessoa');
select is(public.exportar_dados() #>> '{anotacoes,0,texto}', 'Sem bloco.', 'a cópia dos dados inclui as anotações');

select lives_ok($$insert into public.praticas (id, usuario_id, tipo, alvo, nome, dia, segundos, posturas)
  values ('c8111111-1111-1111-1111-111111111111', 'a8111111-1111-1111-1111-111111111111', 'postura', 'gato', 'Gato', current_date, 60, 1)$$, 'o dono registra uma prática');
select lives_ok($$update public.praticas set ajudou = 'um_pouco'$$, 'e responde se ajudou');
select throws_ok($$update public.praticas set ajudou = 'talvez'$$, '23514', null, 'só as três respostas');
select is(public.exportar_dados() #>> '{praticas,0,ajudou}', 'um_pouco', 'a cópia dos dados inclui a resposta');
select throws_ok($$select public.resumo_avaliacoes()$$, '42501', null, 'o resumo é só da API');

set local request.jwt.claims = '{"sub": "a8222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select is_empty($$select * from public.anotacoes$$, 'outra pessoa não vê as anotações');
select is_empty($$update public.praticas set ajudou = 'nao' returning id$$, 'nem responde pela prática alheia');
reset role;

update public.perfis set preferencias = preferencias || '{"idioma": "es"}' where id = 'a8111111-1111-1111-1111-111111111111';
select is((select raw_user_meta_data ->> 'idioma' from auth.users where id = 'a8111111-1111-1111-1111-111111111111'), 'es', 'o idioma da conta vai para os e-mails');
update public.perfis set preferencias = preferencias || '{"idioma": "<b>"}' where id = 'a8111111-1111-1111-1111-111111111111';
select is((select raw_user_meta_data ->> 'idioma' from auth.users where id = 'a8111111-1111-1111-1111-111111111111'), 'es', 'valor desconhecido não vai');
select is((select raw_user_meta_data ->> 'nome' from auth.users where id = 'a8111111-1111-1111-1111-111111111111'), 'Teste', 'o resto dos metadados fica como estava');

delete from auth.users where id = 'a8111111-1111-1111-1111-111111111111';
select is_empty($$select * from public.anotacoes where usuario_id = 'a8111111-1111-1111-1111-111111111111'$$, 'excluir a conta apaga as anotações');

select * from finish();
rollback;
