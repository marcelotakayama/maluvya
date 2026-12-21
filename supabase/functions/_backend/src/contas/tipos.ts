import type { Limites } from '../limites/index.ts';
import type { Resultado } from '../resultado.ts';

/** Códigos de erro que a API devolve. Genéricos de propósito: nunca revelam se um e-mail existe. */
export type CodigoErro =
  | 'dados_invalidos'
  | 'senha_vazada'
  | 'senha_fraca'
  | 'muitas_tentativas'
  | 'credenciais'
  | 'email_nao_confirmado'
  | 'codigo_invalido'
  | 'nao_autenticado'
  | 'falha';

/** Falha de regra: o código e, para dados inválidos, a mensagem de cada campo (pt-BR). */
export type FalhaConta = { codigo: CodigoErro; campos?: Record<string, string> };

export type ResultadoConta<T> = Resultado<T, FalhaConta>;

export type Usuario = { id: string; email: string };

export type Sessao = {
  acesso: string;
  renovacao: string;
  /** Validade do token de acesso, em segundos. */
  expiraEm: number;
  usuario: Usuario;
};

export type Perfil = { nome: string; preferencias: Record<string, unknown> };

/** Erro cru do Auth (código do GoTrue e status HTTP), antes de virar regra. */
export type ErroAuth = { codigo?: string; status?: number };

export type EscopoSaida = 'local' | 'others' | 'global';

/** Porta para o serviço de autenticação (GoTrue do Supabase). */
export type PortaAuth = {
  cadastrar(email: string, senha: string, metadados: Record<string, unknown>): Promise<Resultado<null, ErroAuth>>;
  reenviarCodigo(email: string): Promise<Resultado<null, ErroAuth>>;
  verificarCodigo(email: string, codigo: string): Promise<Resultado<Sessao, ErroAuth>>;
  entrarComSenha(email: string, senha: string): Promise<Resultado<Sessao, ErroAuth>>;
  renovar(renovacao: string): Promise<Resultado<Sessao, ErroAuth>>;
  usuarioDoToken(acesso: string): Promise<Resultado<Usuario, ErroAuth>>;
  definirSenha(acesso: string, senha: string): Promise<Resultado<null, ErroAuth>>;
  encerrarSessoes(acesso: string, escopo: EscopoSaida): Promise<Resultado<null, ErroAuth>>;
};

export type RepoPerfis = {
  ler(usuarioId: string): Promise<Perfil | null>;
  atualizarNome(usuarioId: string, nome: string): Promise<void>;
};

export type VerificadorSenha = {
  /** true se a senha já apareceu em vazamentos. Serviço fora do ar = false (proteção, não bloqueio). */
  vazada(senha: string): Promise<boolean>;
};

export type DepsContas = {
  auth: PortaAuth;
  perfis: RepoPerfis;
  limites: Limites;
  senhas: VerificadorSenha;
  limiteEmail: number;
};
