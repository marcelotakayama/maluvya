import type { Resultado } from '../../dominio/compartilhado/resultado.ts';
import type { EscopoSaida, ErroAuth, Perfil, Sessao, Usuario } from '../../dominio/contas/tipos.ts';
import type { Limites } from '../limites/index.ts';

/** Porta para o serviço de autenticação (implementada pelo adaptador do GoTrue). */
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

/** Porta para os perfis (implementada no Postgres). */
export type RepoPerfis = {
  ler(usuarioId: string): Promise<Perfil | null>;
  atualizarNome(usuarioId: string, nome: string): Promise<void>;
};

export type VerificadorSenha = {
  /** true se a senha já apareceu em vazamentos. Serviço fora do ar = false (proteção, não bloqueio). */
  vazada(senha: string): Promise<boolean>;
};

/** Tudo de que os casos de uso de contas precisam, injetado pela composição. */
export type DepsContas = {
  auth: PortaAuth;
  perfis: RepoPerfis;
  limites: Limites;
  senhas: VerificadorSenha;
  limiteEmail: number;
};
