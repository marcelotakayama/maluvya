-- RLS e regras de cadastro das contas. Rodar: npm run db:test
-- Tudo numa transação desfeita no fim: nenhum dado fica no banco.
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

-- ---------------------------------------------------------------------------
-- Cadastro (trigger em auth.users)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data)
values
  ('11111111-1111-1111-1111-111111111111', 'dona@example.com',
   '{"nome": " Ana ", "maior_de_idade": true, "termos_versao": "2026-12-20", "privacidade_versao": "2026-12-20"}'),
  ('22222222-2222-2222-2222-222222222222', 'outra@example.com',
   '{"nome": "Bia", "maior_de_idade": true, "termos_versao": "2026-12-20", "privacidade_versao": "2026-12-20"}');

select results_eq(
  $$select nome from public.perfis where id = '11111111-1111-1111-1111-111111111111'$$,
  array['Ana'],
  'o cadastro cria o perfil com o nome sem espaços nas pontas'
);
select results_eq(
  $$select count(*) from public.consentimentos where usuario_id = '11111111-1111-1111-1111-111111111111'$$,
  array[2::bigint],
  'o cadastro registra os dois consentimentos'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values
    (gen_random_uuid(), 'semnome@example.com',
     '{"maior_de_idade": true, "termos_versao": "2026-12-20", "privacidade_versao": "2026-12-20"}')$$,
  '22023', 'cadastro_sem_nome',
  'cadastro sem nome é recusado'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values
    (gen_random_uuid(), 'menor@example.com',
     '{"nome": "Cris", "termos_versao": "2026-12-20", "privacidade_versao": "2026-12-20"}')$$,
  '22023', 'cadastro_sem_maioridade',
  'cadastro sem confirmação de 18+ é recusado'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values
    (gen_random_uuid(), 'menor2@example.com',
     '{"nome": "Cris", "maior_de_idade": "sim", "termos_versao": "2026-12-20", "privacidade_versao": "2026-12-20"}')$$,
  '22023', 'cadastro_sem_maioridade',
  '18+ precisa ser o booleano true'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values
    (gen_random_uuid(), 'semtermos@example.com',
     '{"nome": "Dani", "maior_de_idade": true}')$$,
  '22023', 'cadastro_sem_consentimento',
  'cadastro sem aceite dos termos é recusado'
);

-- ---------------------------------------------------------------------------
-- anon: sem grant, nem chega à policy
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$select * from public.perfis$$, '42501', null, 'anon não lê perfis');
select throws_ok($$update public.perfis set nome = 'x'$$, '42501', null, 'anon não altera perfis');
select throws_ok($$select * from public.consentimentos$$, '42501', null, 'anon não lê consentimentos');
select throws_ok(
  $$insert into public.consentimentos (documento, versao) values ('termos', '2027-01-01')$$,
  '42501', null, 'anon não registra consentimento'
);

-- ---------------------------------------------------------------------------
-- dona
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

select results_eq(
  $$select count(*) from public.perfis$$,
  array[1::bigint],
  'a dona vê só o próprio perfil'
);
select results_eq(
  $$update public.perfis set nome = 'Ana Paula', preferencias = '{"versao": 1, "tema": "claro"}'
    where id = '11111111-1111-1111-1111-111111111111' returning nome$$,
  array['Ana Paula'],
  'a dona altera nome e preferências'
);
select throws_ok(
  $$update public.perfis set maior_de_idade_em = now() - interval '1 year'$$,
  '42501', null,
  'a dona não altera a data da declaração de 18+'
);
select throws_ok(
  $$update public.perfis set id = '22222222-2222-2222-2222-222222222222'$$,
  '42501', null,
  'a dona não troca o id do perfil'
);
select throws_ok(
  $$update public.perfis set preferencias = '[]'$$,
  '23514', null,
  'preferências precisam ser um objeto com versão'
);
select throws_ok(
  $$update public.perfis set nome = '   '$$,
  '23514', null,
  'nome em branco é recusado'
);
select throws_ok(
  $$delete from public.perfis$$,
  '42501', null,
  'perfil não é apagado direto (só pela exclusão da conta)'
);
select results_eq(
  $$insert into public.consentimentos (documento, versao) values ('termos', '2027-01-01')
    returning usuario_id$$,
  array['11111111-1111-1111-1111-111111111111'::uuid],
  'a dona aceita uma nova versão dos termos, com o próprio id'
);
select throws_ok(
  $$insert into public.consentimentos (usuario_id, documento, versao)
    values ('22222222-2222-2222-2222-222222222222', 'termos', '2027-01-01')$$,
  '42501', null,
  'ninguém escolhe o usuario_id do consentimento'
);
select throws_ok(
  $$update public.consentimentos set versao = '2020-01-01'$$,
  '42501', null,
  'consentimento não é alterado'
);

-- ---------------------------------------------------------------------------
-- outra usuária: tem grant, quem barra é a policy
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';

select is_empty(
  $$select * from public.perfis where id = '11111111-1111-1111-1111-111111111111'$$,
  'outra usuária não lê o perfil da dona'
);
select is_empty(
  $$update public.perfis set nome = 'Invadido'
    where id = '11111111-1111-1111-1111-111111111111' returning 1$$,
  'outra usuária não altera o perfil da dona'
);
select is_empty(
  $$select * from public.consentimentos where usuario_id = '11111111-1111-1111-1111-111111111111'$$,
  'outra usuária não lê os consentimentos da dona'
);

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$select nome from public.perfis where id = '11111111-1111-1111-1111-111111111111'$$,
  array['Ana Paula'],
  'a tentativa da outra usuária deixou o perfil intacto'
);

-- ---------------------------------------------------------------------------
-- atualizado_em e exclusão da conta
-- ---------------------------------------------------------------------------
reset role;

select ok(
  (select atualizado_em >= criado_em from public.perfis
    where id = '11111111-1111-1111-1111-111111111111'),
  'atualizado_em acompanha a alteração'
);

delete from auth.users where id = '11111111-1111-1111-1111-111111111111';

select is_empty(
  $$select * from public.perfis where id = '11111111-1111-1111-1111-111111111111'$$,
  'excluir a conta apaga o perfil'
);
select is_empty(
  $$select * from public.consentimentos where usuario_id = '11111111-1111-1111-1111-111111111111'$$,
  'excluir a conta apaga os consentimentos'
);
select results_eq(
  $$select count(*) from public.perfis where id = '22222222-2222-2222-2222-222222222222'$$,
  array[1::bigint],
  'excluir uma conta não mexe nas outras'
);

select * from finish();
rollback;
