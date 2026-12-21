/**
 * Contrato da API do Maluvya. O backend implementa, o app consome; mudar um formato
 * aqui quebra o typecheck dos dois lados. Só tipos: importe sempre com `import type`.
 *
 * Rotas (todas sob a URL da API):
 *   POST /contas/cadastro   PedidoCadastro  -> RespostaOk
 *   POST /contas/reenviar   PedidoReenviar  -> RespostaOk
 *   POST /contas/verificar  PedidoVerificar -> RespostaSessao (logado)
 *   POST /contas/entrar     PedidoEntrar    -> RespostaSessao (logado)
 *   GET  /contas/sessao                     -> RespostaSessao
 *   POST /contas/sair                       -> RespostaOk
 *   POST /contas/renovar    PedidoRenovar   -> RespostaRenovar   (só nativo)
 *
 * Web (pedido com Origin permitida): sessão em cookie HttpOnly, nunca token no corpo.
 * Nativo (sem Origin): tokens em `sessao` no corpo; de volta em `Authorization: Bearer`.
 * Erro: status HTTP + ErroApi.
 */

export type RotaContas = '/contas/cadastro' | '/contas/reenviar' | '/contas/verificar' | '/contas/entrar' | '/contas/sessao' | '/contas/sair' | '/contas/renovar';

/** Códigos de erro. Genéricos de propósito: nunca revelam se um e-mail existe. */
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

/** Erros da porta de entrada, fora das regras (rota, método, origem, servidor). */
export type CodigoErroHttp = 'nao_encontrado' | 'metodo' | 'origem';

export type ErroApi = {
  erro: CodigoErro | CodigoErroHttp;
  /** Em `dados_invalidos`: a mensagem (pt-BR) de cada campo, pronta para a tela. */
  campos?: Record<string, string>;
};

export type PedidoCadastro = { nome: string; email: string; senha: string; maiorDeIdade: boolean; aceite: boolean };
export type PedidoReenviar = { email: string };
export type PedidoVerificar = { email: string; codigo: string; senha: string; nome?: string };
export type PedidoEntrar = { email: string; senha: string };
export type PedidoRenovar = { renovacao: string };

export type Perfil = { nome: string; preferencias: Record<string, unknown> };

/** Tokens do app nativo. `expiraEm`: validade do token de acesso, em segundos. */
export type Tokens = { acesso: string; renovacao: string; expiraEm: number };

export type RespostaOk = { ok: true };

export type RespostaSessao =
  | { logado: false }
  | { logado: true; email: string; perfil: Perfil | null; /** só no nativo */ sessao?: Tokens };

export type RespostaRenovar = { sessao: Tokens };
