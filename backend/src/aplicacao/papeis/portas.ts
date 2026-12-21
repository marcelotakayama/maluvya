import type { Papel } from '../../dominio/papeis/regras.ts';

/** Um usuário como a administração vê. */
export type UsuarioListado = { id: string; email: string; nome: string; papel: Papel; criadoEm: string };

/** Porta para os papéis (implementada no Postgres). */
export type RepoPapeis = {
  /** Papel do próprio usuário, lido como ele mesmo (a RLS confere). null se não há perfil. */
  papelDe(usuarioId: string): Promise<Papel | null>;
  listar(busca: string, limite: number, deslocamento: number): Promise<UsuarioListado[]>;
  porEmail(email: string): Promise<UsuarioListado | null>;
  /**
   * Troca o papel, registra quem trocou (null = sistema) e encerra as sessões do alvo.
   * Devolve o papel anterior, ou null se o usuário não existe.
   */
  trocar(por: string | null, alvoId: string, papel: Papel): Promise<Papel | null>;
};

export type DepsPapeis = { papeis: RepoPapeis };
