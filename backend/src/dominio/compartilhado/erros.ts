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
  | 'segundo_fator'
  | 'proprio_papel'
  | 'usuario_inexistente'
  | 'ultimo_admin'
  | 'limite_sequencias'
  | 'limite_favoritos'
  | 'limite_anotacoes'
  | 'inexistente'
  | 'desatualizado'
  | 'limite_chamados'
  | 'chamado_repetido'
  | 'chamado_encerrado'
  | 'suporte_bloqueado'
  | 'limite_anexos'
  | 'anexos_indisponiveis'
  | 'falha';

/** Falha de regra: o código e, para dados inválidos, a mensagem de cada campo (pt-BR). */
export type Falha = { codigo: CodigoErro; campos?: Record<string, string> };

export type ResultadoRegra<T> = Resultado<T, Falha>;
