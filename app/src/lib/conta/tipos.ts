export type Perfil = { nome: string; preferencias: Record<string, unknown> };

export type EstadoConta =
  /** Servidor de contas não configurado (.env): a biblioteca segue normal, sem botão de conta. */
  | { status: 'indisponivel' }
  | { status: 'carregando' }
  | { status: 'anonimo' }
  | { status: 'logado'; email: string; perfil: Perfil | null };

/** Códigos que o BFF e o mapeamento de erros do supabase-js devolvem. */
export type CodigoErro =
  | 'dados_invalidos'
  | 'senha_vazada'
  | 'senha_fraca'
  | 'muitas_tentativas'
  | 'credenciais'
  | 'email_nao_confirmado'
  | 'codigo_invalido'
  | 'sem_conexao'
  | 'falha';

export type Resultado = { ok: true } | { ok: false; erro: CodigoErro };

export type DadosCadastro = {
  nome: string;
  email: string;
  senha: string;
  maiorDeIdade: true;
  aceite: true;
};
