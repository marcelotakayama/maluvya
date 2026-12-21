-- Limite de tentativas do BFF de auth. Rodar: npm run db:test
-- Tudo numa transação desfeita no fim: nenhum dado fica no banco.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

-- Chaves de teste (o BFF manda SHA-256 em hex).
\set k1 '\'' 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' '\''
\set k2 '\'' 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' '\''

-- ---------------------------------------------------------------------------
-- anon e authenticated: nada
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$select * from public.limites_auth$$, '42501', null, 'anon não lê limites_auth');
select throws_ok(
  $$insert into public.limites_auth (chave) values (repeat('c', 64))$$,
  '42501', null, 'anon não grava em limites_auth'
);
select throws_ok(
  $$select public.consumir_limite(repeat('c', 64), 5, 60)$$,
  '42501', null, 'anon não executa consumir_limite'
);
select throws_ok($$select public.limpar_limite(repeat('c', 64))$$, '42501', null, 'anon não executa limpar_limite');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select throws_ok($$select * from public.limites_auth$$, '42501', null, 'authenticated não lê limites_auth');
select throws_ok(
  $$delete from public.limites_auth$$,
  '42501', null, 'authenticated não apaga limites_auth'
);
select throws_ok(
  $$select public.consumir_limite(repeat('c', 64), 5, 60)$$,
  '42501', null, 'authenticated não executa consumir_limite'
);
reset role;

-- ---------------------------------------------------------------------------
-- service_role (a Edge Function): conta, barra no limite, zera
-- ---------------------------------------------------------------------------
set local role service_role;
select is(
  (select array_agg(public.consumir_limite(:k1, 3, 900)) from generate_series(1, 3)),
  array[true, true, true],
  'três tentativas cabem num limite de 3'
);
select is(public.consumir_limite(:k1, 3, 900), false, 'a quarta é barrada');
select is((select count(*)::int from public.limites_auth where chave = :k1), 3, 'tentativa barrada não é gravada');
select is(public.consumir_limite(:k2, 3, 900), true, 'outra chave tem a própria contagem');
select lives_ok(format('select public.limpar_limite(%L)', :k1), 'limpar_limite roda');
select is(public.consumir_limite(:k1, 3, 900), true, 'depois de limpar, a chave volta a passar');

-- Janela: tentativas mais velhas que a janela não contam.
update public.limites_auth set criado_em = now() - interval '1 hour' where chave = :k2;
select is(
  (select array_agg(public.consumir_limite(:k2, 1, 900)) from generate_series(1, 1)),
  array[true],
  'tentativa fora da janela não conta'
);
reset role;

select * from finish();
rollback;
