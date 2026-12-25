-- Favoritos: dono, formato, cascata e exportação. Rodar: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select id::uuid, email, now(),
  '{"nome": "Teste", "maior_de_idade": true, "termos_versao": "2026-12-24", "privacidade_versao": "2026-12-24"}'
from (values
  ('e1111111-1111-1111-1111-111111111111', 'fav1@example.com'),
  ('e2222222-2222-2222-2222-222222222222', 'fav2@example.com')
) as c (id, email);
insert into public.publicacoes (id, nome, descricao, itens, status, publicada, publicada_em) values
  ('f1111111-1111-1111-1111-111111111111', 'Costas', 'Para soltar as costas.', '[{"pose": "gato", "duracao": null}]', 'publicada', '{"nome": "Costas"}', now());

set local role anon;
select throws_ok($$select * from public.favoritos$$, '42501', null, 'anon não lê favoritos');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "e1111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select lives_ok($$insert into public.favoritos (usuario_id, pose) values ('e1111111-1111-1111-1111-111111111111', 'gato')$$, 'o dono marca uma postura');
select lives_ok($$insert into public.favoritos (usuario_id, pronta_id) values ('e1111111-1111-1111-1111-111111111111', 'f1111111-1111-1111-1111-111111111111')$$, 'o dono marca uma sequência pronta');
select throws_ok($$insert into public.favoritos (usuario_id, pose) values ('e1111111-1111-1111-1111-111111111111', 'gato')$$, '23505', null, 'a mesma postura não entra duas vezes');
select throws_ok($$insert into public.favoritos (usuario_id) values ('e1111111-1111-1111-1111-111111111111')$$, '23514', null, 'favorito sem alvo não entra');
select throws_ok($$insert into public.favoritos (usuario_id, pose, pronta_id) values ('e1111111-1111-1111-1111-111111111111', 'arco', 'f1111111-1111-1111-1111-111111111111')$$, '23514', null, 'nem com os dois');
select throws_ok($$insert into public.favoritos (usuario_id, pose) values ('e1111111-1111-1111-1111-111111111111', 'Não é slug')$$, '23514', null, 'postura fora do formato não entra');
select throws_ok($$insert into public.favoritos (usuario_id, pose) values ('e2222222-2222-2222-2222-222222222222', 'gato')$$, '42501', null, 'ninguém marca por outra pessoa');
select throws_ok($$update public.favoritos set pose = 'arco'$$, '42501', null, 'favorito não se altera');
select is(public.exportar_dados() #>> '{favoritos,0,postura}', 'gato', 'a cópia dos dados inclui a postura');
select is(public.exportar_dados() #>> '{favoritos,1,sequencia_pronta}', 'Costas', 'e a sequência pronta');

set local request.jwt.claims = '{"sub": "e2222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select is_empty($$select * from public.favoritos$$, 'outra pessoa não vê');
select is_empty($$delete from public.favoritos returning id$$, 'outra pessoa não desmarca');
reset role;

update public.publicacoes set status = 'retirada', publicada = null, publicada_em = null where id = 'f1111111-1111-1111-1111-111111111111';
select is((select count(*)::int from public.favoritos where pronta_id = 'f1111111-1111-1111-1111-111111111111'), 1, 'sequência fora do ar continua favorita');
set local role authenticated;
set local request.jwt.claims = '{"sub": "e1111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select is(public.exportar_dados() #>> '{favoritos,1,sequencia_pronta_id}', 'f1111111-1111-1111-1111-111111111111', 'e a cópia dos dados ainda diz qual é');
reset role;
delete from public.publicacoes where id = 'f1111111-1111-1111-1111-111111111111';
select is((select count(*)::int from public.favoritos where usuario_id = 'e1111111-1111-1111-1111-111111111111'), 1, 'sequência excluída sai dos favoritos');
delete from auth.users where id = 'e1111111-1111-1111-1111-111111111111';
select is_empty($$select * from public.favoritos where usuario_id = 'e1111111-1111-1111-1111-111111111111'$$, 'excluir a conta apaga os favoritos');

select * from finish();
rollback;
