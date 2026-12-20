import type { CodigoErro } from './tipos';

/** Texto de cada erro. Genérico de propósito: nunca diz se um e-mail existe. */
export const MENSAGEM_ERRO: Record<CodigoErro, string> = {
  dados_invalidos: 'Confira os campos e tente de novo.',
  senha_vazada: 'Essa senha já apareceu em vazamentos de dados de outros sites. Escolha outra.',
  senha_fraca: 'A senha precisa ter pelo menos 8 caracteres.',
  muitas_tentativas: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  credenciais: 'E-mail ou senha incorretos.',
  email_nao_confirmado: 'Falta confirmar seu e-mail. Enviamos um novo código.',
  codigo_invalido: 'Código incorreto ou vencido. Confira o e-mail ou peça outro.',
  sem_conexao: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
  falha: 'Algo deu errado. Tente de novo em instantes.',
};

const CONHECIDOS = new Set<string>(Object.keys(MENSAGEM_ERRO));

export const codigoValido = (c: unknown): CodigoErro =>
  typeof c === 'string' && CONHECIDOS.has(c) ? (c as CodigoErro) : 'falha';

/** Erros do supabase-js (caminho nativo) para os mesmos códigos do BFF. */
export function codigoDoAuth(e: { code?: string; status?: number; name?: string }): CodigoErro {
  switch (e.code) {
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'muitas_tentativas';
    case 'weak_password':
      return 'senha_fraca';
    case 'invalid_credentials':
      return 'credenciais';
    case 'email_not_confirmed':
      return 'email_nao_confirmado';
    case 'otp_expired':
      return 'codigo_invalido';
  }
  if (e.status === 429) return 'muitas_tentativas';
  if (e.name === 'AuthRetryableFetchError') return 'sem_conexao';
  return 'falha';
}
