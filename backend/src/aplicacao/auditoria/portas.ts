/** O que um admin faz com dados ou conteúdo de outra pessoa. Troca de papel tem registro próprio (`trocas_papel`). */
export type AcaoAdmin =
  | 'chamado_aberto'
  | 'chamado_respondido'
  | 'chamado_anotado'
  | 'chamado_alterado'
  | 'pessoa_suspensa'
  | 'pessoa_liberada'
  | 'publicacao_aprovada'
  | 'publicacao_rejeitada'
  | 'publicacao_retirada'
  | 'perfil_ocultado'
  | 'perfil_mostrado';

/** Porta do registro de ações. Se não der para registrar, a ação falha: nada acontece sem rastro. */
export type Auditoria = {
  /** `alvoId`: o chamado, a pessoa ou a publicação. `detalhe` nunca leva texto escrito por alguém. */
  registrar(adminId: string, acao: AcaoAdmin, alvoId: string, detalhe?: Record<string, string | number | boolean | null>): Promise<void>;
};

export type DepsAuditoria = { auditoria: Auditoria };
