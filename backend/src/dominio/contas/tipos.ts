import type { Resultado } from '../compartilhado/resultado.ts';

/** Códigos de erro das regras de contas (o contrato da API usa os mesmos). */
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

/** Erro cru do serviço de autenticação (código e status HTTP), antes de virar regra. */
export type ErroAuth = { codigo?: string; status?: number };

export type EscopoSaida = 'local' | 'others' | 'global';
