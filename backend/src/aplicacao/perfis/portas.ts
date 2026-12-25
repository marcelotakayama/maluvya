import type { DadosPerfil, MeuPerfil, PerfilPublico } from '../../dominio/perfis/regras.ts';

/** Porta para os perfis públicos (implementada no Postgres). */
export type RepoPerfisPublicos = {
  /** O da própria pessoa; null se ela não criou. */
  meu(usuarioId: string): Promise<MeuPerfil | null>;
  /** Cria ou altera o da própria pessoa. Não mexe no que um admin ocultou. */
  salvar(usuarioId: string, dados: DadosPerfil): Promise<MeuPerfil>;
  /** O de qualquer pessoa que quis aparecer, oculto ou não; null se não há. */
  ler(id: string): Promise<PerfilPublico | null>;
  /** false se o perfil não existe. */
  ocultar(id: string, oculto: boolean): Promise<boolean>;
};

export type DepsPerfis = { perfisPublicos: RepoPerfisPublicos };
