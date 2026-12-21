import type { Papel } from '../../dominio/papeis/regras.ts';

/** Um usuário como a administração vê. `confirmado`: já confirmou o e-mail. */
export type UsuarioListado = { id: string; email: string; nome: string; papel: Papel; criadoEm: string; confirmado: boolean };

/** Contas confirmadas, por papel e novas na semana; `pendentes`: ainda sem confirmar o e-mail. */
export type ResumoUsuarios = { total: number; aluno: number; professor: number; admin: number; novos7Dias: number; pendentes: number };

/** Porta para os papéis (implementada no Postgres). */
export type RepoPapeis = {
  /** Papel do próprio usuário, lido como ele mesmo (a RLS confere). null se não há perfil. */
  papelDe(usuarioId: string): Promise<Papel | null>;
  listar(busca: string, limite: number, deslocamento: number): Promise<UsuarioListado[]>;
  porEmail(email: string): Promise<UsuarioListado | null>;
  resumo(): Promise<ResumoUsuarios>;
  /**
   * Troca o papel, registra quem trocou (null = sistema) e encerra as sessões do alvo.
   * Devolve o papel anterior, ou null se o usuário não existe.
   */
  trocar(por: string | null, alvoId: string, papel: Papel): Promise<Papel | null>;
};

export type DepsPapeis = { papeis: RepoPapeis };
