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
 * Administração (só admin; sessão como nas outras rotas, sem limite por IP):
 *   GET  /admin/resumo                           -> RespostaResumo
 *   GET  /admin/usuarios?busca=&pagina=          -> RespostaUsuarios
 *   POST /admin/usuarios/papel  PedidoTrocarPapel -> RespostaPapelTrocado
 *
 * Web (pedido com Origin permitida): sessão em cookie HttpOnly, nunca token no corpo.
 * Nativo (sem Origin): tokens em `sessao` no corpo; de volta em `Authorization: Bearer`.
 * Erro: status HTTP + ErroApi.
 */

export type RotaAdmin = '/admin/resumo' | '/admin/usuarios' | '/admin/usuarios/papel';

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
  /** Logado, mas o papel não permite (403). */
  | 'sem_permissao'
  /** Ninguém troca o próprio papel (400). */
  | 'proprio_papel'
  /** Alvo de uma ação de admin que não existe (404). */
  | 'usuario_inexistente'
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

/** Papéis, do menor para o maior; cada um pode tudo o que os de baixo podem. Todo cadastro nasce aluno. */
export type Papel = 'aluno' | 'professor' | 'admin';

/** `papel` serve para o app decidir o que mostrar; quem decide o que é permitido é a API. */
export type Perfil = { nome: string; preferencias: Record<string, unknown>; papel: Papel };

/** Tokens do app nativo. `expiraEm`: validade do token de acesso, em segundos. */
export type Tokens = { acesso: string; renovacao: string; expiraEm: number };

export type RespostaOk = { ok: true };

export type RespostaSessao =
  | { logado: false }
  | { logado: true; email: string; perfil: Perfil | null; /** só no nativo */ sessao?: Tokens };

export type RespostaRenovar = { sessao: Tokens };

/** `confirmado`: a conta já confirmou o e-mail (sem isso, ainda não entra). */
export type UsuarioAdmin = { id: string; email: string; nome: string; papel: Papel; criadoEm: string; confirmado: boolean };

/** Contas confirmadas (total, por papel e novas nos últimos 7 dias) e as que esperam o código. */
export type RespostaResumo = { total: number; aluno: number; professor: number; admin: number; novos7Dias: number; pendentes: number };

/** Página de usuários (20 por página). `temMais`: há próxima página. */
export type RespostaUsuarios = { usuarios: UsuarioAdmin[]; pagina: number; temMais: boolean };

export type PedidoTrocarPapel = { usuarioId: string; papel: Papel };

/** Trocar o papel encerra as sessões da pessoa: ela entra de novo já com o papel novo. */
export type RespostaPapelTrocado = { usuarioId: string; papel: Papel; anterior: Papel };
