export type Perfil = { nome: string; preferencias: Record<string, unknown> };

export type EstadoConta =
  /** Servidor de contas não configurado (.env): a biblioteca segue normal, sem botão de conta. */
  | { status: 'indisponivel' }
  | { status: 'carregando' }
  | { status: 'anonimo' }
  | { status: 'logado'; email: string; perfil: Perfil | null };

/** Códigos que a API devolve (supabase/functions/_backend/src/contas/tipos.ts), mais `sem_conexao`, do próprio app. */
export type CodigoErro =
  | 'dados_invalidos'
  | 'senha_vazada'
  | 'senha_fraca'
  | 'muitas_tentativas'
  | 'credenciais'
  | 'email_nao_confirmado'
  | 'codigo_invalido'
  | 'nao_autenticado'
  | 'sem_conexao'
  | 'falha';

/** Falha da API: o código e, em dados inválidos, a mensagem de cada campo (já em pt-BR). */
export type Falha = { ok: false; erro: CodigoErro; campos?: Record<string, string> };

export type Resultado = { ok: true } | Falha;

/** O que a tela manda; quem valida é a API. */
export type DadosCadastro = {
  nome: string;
  email: string;
  senha: string;
  maiorDeIdade: boolean;
  aceite: boolean;
};

/** Tokens do app nativo (a web nunca os vê: cookie HttpOnly). */
export type Tokens = { acesso: string; renovacao: string; expiraEm: number };

/** Resposta de /sessao, /entrar e /verificar. `sessao` só vem no nativo. */
export type RespostaSessao = { logado: boolean; email?: string; perfil?: Perfil | null; sessao?: Tokens };
