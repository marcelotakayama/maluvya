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

export type Objetivo = 'costas' | 'quadril' | 'pernas' | 'pescoco-e-ombros' | 'depois-do-treino' | 'na-cadeira';
export type Idioma = 'pt' | 'en' | 'es';
export type Lugar = 'casa' | 'trabalho' | 'academia';

/** O que a pessoa escolheu; o que falta ainda não foi respondido. */
export type Preferencias = {
  /** Marca do formato, posta pelo banco. O app não manda. */
  versao?: number;
  objetivos?: Objetivo[];
  lugar?: Lugar | null;
  /** Minutos por prática. */
  tempo?: 5 | 10 | 20 | null;
  /** Guarda o histórico de práticas. */
  historico?: boolean;
  /** Dias por semana que a pessoa quer praticar; null = sem meta. */
  meta?: number | null;
  /** Idioma das telas e dos e-mails. */
  idioma?: Idioma;
  /** Já viu (ou pulou) as perguntas do primeiro acesso. */
  perguntas?: true;
};

export type Perfil = { nome: string; preferencias: Preferencias; papel: Papel };

/** Erro cru do serviço de autenticação (código e status HTTP), antes de virar regra. */
export type ErroAuth = { codigo?: string; status?: number };

export type Documento = 'termos' | 'privacidade';

export type Consentimento = { documento: Documento; versao: string };

export type ResultadoExclusao = 'excluida' | 'inexistente' | 'ultimo_admin';

/** Que tipo de código o Auth confere: do cadastro, da recuperação ou da troca de e-mail. */
export type TipoCodigo = 'email' | 'recovery' | 'email_change';

export type EscopoSaida = 'local' | 'others' | 'global';
