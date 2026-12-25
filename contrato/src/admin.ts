// Painel: resumo, usuários e pendências.
import type { Papel } from './contas.ts';

export type RotaAdmin =
  | '/admin/resumo'
  | '/admin/usuarios'
  | '/admin/usuarios/papel'
  | '/admin/perfis/ocultar'
  | '/admin/pendencias'
  | '/admin/avaliacoes'
  | '/admin/publicacoes'
  | '/admin/publicacoes/decidir'
  | '/admin/publicacoes/retirar'
  | '/admin/chamados'
  | '/admin/chamado'
  | '/admin/chamados/responder'
  | '/admin/chamados/alterar'
  | '/admin/chamados/bloquear'
  | '/admin/filtros'
  | '/admin/filtros/salvar'
  | '/admin/filtros/excluir';

/** `confirmado`: a conta já confirmou o e-mail (sem isso, ainda não entra). */
export type UsuarioAdmin = { id: string; email: string; nome: string; papel: Papel; criadoEm: string; confirmado: boolean };

/** Contas confirmadas (total, por papel e novas nos últimos 7 dias) e as que esperam o código. */
export type RespostaResumo = { total: number; aluno: number; professor: number; admin: number; novos7Dias: number; pendentes: number };

/** Página de usuários (20 por página). `temMais`: há próxima página. */
export type RespostaUsuarios = { usuarios: UsuarioAdmin[]; pagina: number; temMais: boolean };

export type PedidoTrocarPapel = { usuarioId: string; papel: Papel };

/** Trocar o papel encerra as sessões da pessoa: ela entra de novo já com o papel novo. */
export type RespostaPapelTrocado = { usuarioId: string; papel: Papel; anterior: Papel };

/** O que espera um admin. */
export type RespostaPendencias = { chamados: number; suspeitos: number; publicacoes: number };
