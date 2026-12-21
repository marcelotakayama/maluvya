// Fábrica de dados de teste, como o ExMachina: `criarUsuario(tx, { nome: 'Bia' })`.
import type postgres from 'postgres';
import type { Perfil, Sessao, Usuario } from '../../src/aplicacao/contas/index.ts';
import type { UsuarioListado } from '../../src/aplicacao/papeis/index.ts';
import { VERSAO_PRIVACIDADE, VERSAO_TERMOS } from '../../src/dominio/contas/regras.ts';

let n = 0;
const sequencia = () => `${Date.now().toString(36)}${(n++).toString(36)}`;

export const emailNovo = (prefixo = 'pessoa') => `${prefixo}-${sequencia()}@example.com`;

/** Usuário no banco: o trigger de cadastro cria o perfil e os consentimentos. */
export async function criarUsuario(
  tx: postgres.TransactionSql,
  attrs: { nome?: string; email?: string } = {},
): Promise<Usuario & { nome: string }> {
  const nome = attrs.nome ?? 'Ana Teste';
  const email = attrs.email ?? emailNovo();
  const meta = { nome, maior_de_idade: true, termos_versao: VERSAO_TERMOS, privacidade_versao: VERSAO_PRIVACIDADE };
  const [u] = await tx<{ id: string }[]>`
    insert into auth.users (id, email, raw_user_meta_data)
    values (gen_random_uuid(), ${email}, ${tx.json(meta)})
    returning id`;
  return { id: u!.id, email, nome };
}

export const usuario = (attrs: Partial<Usuario> = {}): Usuario => ({
  id: '00000000-0000-4000-8000-000000000001',
  email: 'ana@example.com',
  ...attrs,
});

export const sessao = (attrs: Partial<Sessao> = {}): Sessao => ({
  acesso: `acesso-${sequencia()}`,
  renovacao: `renovacao-${sequencia()}`,
  expiraEm: 3600,
  usuario: usuario(),
  ...attrs,
});

export const perfil = (attrs: Partial<Perfil> = {}): Perfil => ({ nome: 'Ana Teste', preferencias: { versao: 1 }, papel: 'aluno', ...attrs });

export const dadosCadastro = (attrs: Record<string, unknown> = {}) => ({
  nome: 'Ana Teste',
  email: 'ana@example.com',
  senha: 'uma frase bem longa',
  maiorDeIdade: true,
  aceite: true,
  ...attrs,
});

export const usuarioListado = (attrs: Partial<UsuarioListado> = {}): UsuarioListado => ({
  id: '00000000-0000-4000-8000-000000000002',
  email: 'bia@example.com',
  nome: 'Bia',
  papel: 'aluno',
  criadoEm: '2026-12-21T00:00:00.000Z',
  confirmado: true,
  ...attrs,
});
