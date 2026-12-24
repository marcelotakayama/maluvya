-- Publicações e central de atendimento: quem lê o quê, exclusão, fila de arquivos e limpeza. Rodar: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select id::uuid, email, now(),
  '{"nome": "Teste", "maior_de_idade": true, "termos_versao": "2026-12-24", "privacidade_versao": "2026-12-24"}'
from (values
  ('e1111111-1111-1111-1111-111111111111', 'sup1@example.com'),
  ('e2222222-2222-2222-2222-222222222222', 'sup2@example.com'),
  ('e3333333-3333-3333-3333-333333333333', 'supadmin@example.com')
) as c (id, email);

set local role service_role;
insert into public.publicacoes (id, autor_id, nome, descricao, itens, status)
  values ('f1111111-1111-1111-1111-111111111111', 'e1111111-1111-1111-1111-111111111111', 'Cadeira', 'Para fazer sentado.', '[{"pose": "gato"}]', 'em_analise');
select throws_ok($$update public.publicacoes set status = 'publicada'$$, '23514', null, 'publicada sem a cópia no ar não existe');
insert into public.chamados (id, usuario_id, categoria, assunto, impressao, suspeito, sinais)
  values ('a1111111-1111-1111-1111-111111111111', 'e1111111-1111-1111-1111-111111111111', 'erro', 'Travou', 'x', true, '{links}');
insert into public.mensagens_chamado (id, chamado_id, autor_id, do_atendimento, interna, texto) values
  ('b1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 'e1111111-1111-1111-1111-111111111111', false, false, 'O app travou'),
  ('b2222222-2222-2222-2222-222222222222', 'a1111111-1111-1111-1111-111111111111', 'e3333333-3333-3333-3333-333333333333', true, true, 'nota secreta'),
  ('b3333333-3333-3333-3333-333333333333', 'a1111111-1111-1111-1111-111111111111', 'e3333333-3333-3333-3333-333333333333', true, false, 'Vamos ver');
insert into public.anexos (id, usuario_id, mensagem_id, caminho, nome, tipo, tamanho) values
  ('c1111111-1111-1111-1111-111111111111', 'e1111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'arq-1', 'tela.png', 'image/png', 10),
  ('c2222222-2222-2222-2222-222222222222', 'e3333333-3333-3333-3333-333333333333', 'b2222222-2222-2222-2222-222222222222', 'arq-2', 'interno.png', 'image/png', 10);
select throws_ok($$insert into public.mensagens_chamado (id, chamado_id, do_atendimento, interna, texto)
  values (gen_random_uuid(), 'a1111111-1111-1111-1111-111111111111', false, true, 'x')$$, '23514', null, 'só o atendimento escreve nota interna');
reset role;

set local role anon;
select throws_ok($$select id from public.chamados$$, '42501', null, 'anon não lê chamados');
select throws_ok($$select id from public.publicacoes$$, '42501', null, 'anon não lê publicações');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "e1111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select throws_ok($$select id from public.publicacoes$$, '42501', null, 'nem o autor lê publicações direto no banco');
select throws_ok($$insert into public.publicacoes (id, nome, descricao, itens, status, publicada)
  values (gen_random_uuid(), 'X', 'descrição longa', '[{"pose": "gato"}]', 'publicada', '{}')$$, '42501', null, 'ninguém se publica direto no banco');
select is((select count(*)::int from public.chamados), 1, 'o dono lê o próprio chamado');
select throws_ok($$select sinais from public.chamados$$, '42501', null, 'o dono não vê os sinais de abuso');
select throws_ok($$select prioridade from public.chamados$$, '42501', null, 'nem a prioridade');
select results_eq($$select texto from public.mensagens_chamado order by texto$$, $$values ('O app travou'), ('Vamos ver')$$, 'o dono não lê a nota interna');
select throws_ok($$select autor_id from public.mensagens_chamado$$, '42501', null, 'nem quem do atendimento respondeu');
select results_eq($$select nome from public.anexos$$, $$values ('tela.png')$$, 'o dono não lê o anexo da nota interna');
select throws_ok($$insert into public.chamados (id, usuario_id, categoria, assunto, impressao)
  values (gen_random_uuid(), 'e1111111-1111-1111-1111-111111111111', 'erro', 'x', 'x')$$, '42501', null, 'chamado só nasce pela API (limites contra spam)');
select throws_ok($$insert into public.mensagens_chamado (id, chamado_id, texto)
  values (gen_random_uuid(), 'a1111111-1111-1111-1111-111111111111', 'x')$$, '42501', null, 'mensagem também');
select throws_ok($$select * from public.suporte_bloqueios$$, '42501', null, 'bloqueios são só da API');
select throws_ok($$select * from public.filtros_atendimento$$, '42501', null, 'filtros também');
select is_empty($$select id from storage.objects where bucket_id = 'anexos'$$, 'ninguém lista os arquivos');
select unalike(public.exportar_dados()::text, '%nota secreta%', 'a cópia dos dados não traz nota interna');
select is(public.exportar_dados() #>> '{chamados,0,mensagens,0,anexos,0}', 'tela.png', 'a cópia traz chamados, mensagens e anexos');
select is(public.exportar_dados() #>> '{publicacoes,0,nome}', 'Cadeira', 'a cópia traz as publicações');

set local request.jwt.claims = '{"sub": "e2222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select is_empty($$select id from public.chamados$$, 'outra pessoa não vê o chamado');
select is_empty($$select id from public.mensagens_chamado$$, 'nem as mensagens');
select is_empty($$select id from public.anexos$$, 'nem os anexos');
reset role;

delete from auth.users where id = 'e3333333-3333-3333-3333-333333333333';
select is((select count(*)::int from public.mensagens_chamado where do_atendimento), 2, 'admin que sai não leva as respostas');

update public.chamados set status = 'aguardando', atualizado_em = now() - interval '15 days';
insert into public.anexos (id, caminho, nome, tipo, tamanho, criado_em) values (gen_random_uuid(), 'arq-solto', 'x', 'image/png', 1, now() - interval '2 days');
select public.limpar_expirados();
select is((select status from public.chamados where id = 'a1111111-1111-1111-1111-111111111111'), 'encerrado', 'chamado parado há 14 dias é encerrado');
select ok(exists (select 1 from public.arquivos_a_apagar where caminho = 'arq-solto'), 'anexo nunca usado vai para a fila de exclusão');

delete from auth.users where id = 'e1111111-1111-1111-1111-111111111111';
select is((select count(*)::int from public.arquivos_a_apagar where caminho in ('arq-1', 'arq-2')), 2, 'excluir a conta manda apagar os arquivos dos chamados');

select ok(not has_function_privilege('authenticated', 'public.email_de(uuid)', 'execute'), 'só a service role acha o e-mail de alguém');

select * from finish();
rollback;
