import type { Resultado } from './resultado.ts';

/** Códigos de erro das regras (o contrato da API usa os mesmos). */
export type CodigoErro =
  | 'dados_invalidos'
  | 'senha_vazada'
  | 'senha_fraca'
  | 'muitas_tentativas'
  | 'credenciais'
  | 'email_nao_confirmado'
  | 'codigo_invalido'
  | 'nao_autenticado'
  | 'sem_permissao'
  | 'proprio_papel'
  | 'usuario_inexistente'
  | 'falha';

/** Falha de regra: o código e, para dados inválidos, a mensagem de cada campo (pt-BR). */
export type Falha = { codigo: CodigoErro; campos?: Record<string, string> };

export type ResultadoRegra<T> = Resultado<T, Falha>;
