-- Contas de teste do ambiente LOCAL (rodam no `npx supabase db reset`). Nunca em produção.
-- Senhas fixas e públicas de propósito: servem só para testar os papéis em dev.
--   aluno@example.com      / aluno-maluvya-teste      (aluno)
--   professor@example.com  / professor-maluvya-teste  (professor)
-- O admin não vem daqui: promova a sua conta com `npm run papel -- <seu-email> admin`.

do $$
declare
  conta record;
begin
  for conta in
    select * from (values
      ('5eed0000-0000-4000-8000-000000000001'::uuid, 'aluno@example.com', 'aluno-maluvya-teste', 'Aluno Teste', 'aluno'::public.papel),
      ('5eed0000-0000-4000-8000-000000000002'::uuid, 'professor@example.com', 'professor-maluvya-teste', 'Professor Teste', 'professor'::public.papel)
    ) as c (id, email, senha, nome, papel)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', conta.id, 'authenticated', 'authenticated', conta.email,
      extensions.crypt(conta.senha, extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}',
      jsonb_build_object('nome', conta.nome, 'maior_de_idade', true, 'termos_versao', '2026-12-20', 'privacidade_versao', '2026-12-20'),
      now(), now(), '', '', '', ''
    ) on conflict (id) do nothing;

    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (
      conta.id, conta.id, conta.id::text, 'email',
      jsonb_build_object('sub', conta.id::text, 'email', conta.email, 'email_verified', true),
      now(), now(), now()
    ) on conflict do nothing;

    perform public.trocar_papel(null, conta.id, conta.papel);
  end loop;
end;
$$;
