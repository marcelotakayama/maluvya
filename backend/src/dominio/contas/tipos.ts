export type { CodigoErro } from '../compartilhado/erros.ts';
export type { Falha as FalhaConta, ResultadoRegra as ResultadoConta } from '../compartilhado/erros.ts';
import type { Papel } from '../papeis/regras.ts';

export type Usuario = {
  id: string;
  email: string;
  /** Aplicativo autenticador já confirmado; null = sem verificação em duas etapas. */
  fatorId: string | null;
  /** Esta sessão passou pela segunda etapa. */
  forte: boolean;
};

/** Situação da verificação em duas etapas nesta sessão. */
export type SituacaoFator = 'nenhum' | 'pendente' | 'confirmado';

/** Autenticador recém-criado, à espera do primeiro código. `qr`: SVG da `uri`. */
export type NovoFator = { fatorId: string; segredo: string; uri: string; qr: string };

export type Sessao = {
  acesso: string;
  renovacao: string;
  /** Validade do token de acesso, em segundos. */
  expiraEm: number;
  usuario: Usuario;
};

export type Perfil = { nome: string; preferencias: Record<string, unknown>; papel: Papel };

/** Erro cru do serviço de autenticação (código e status HTTP), antes de virar regra. */
export type ErroAuth = { codigo?: string; status?: number };

export type Documento = 'termos' | 'privacidade';

export type Consentimento = { documento: Documento; versao: string };

export type ResultadoExclusao = 'excluida' | 'inexistente' | 'ultimo_admin';

/** Que tipo de código o Auth confere: do cadastro, da recuperação ou da troca de e-mail. */
export type TipoCodigo = 'email' | 'recovery' | 'email_change';

export type EscopoSaida = 'local' | 'others' | 'global';
