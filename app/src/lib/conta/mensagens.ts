import type { CodigoErro, Papel } from './tipos';

/** Texto de cada erro. Genérico de propósito: nunca diz se um e-mail existe. */
export const MENSAGEM_ERRO: Record<CodigoErro, string> = {
  dados_invalidos: 'Confira os campos e tente de novo.',
  senha_vazada: 'Essa senha já apareceu em vazamentos de dados de outros sites. Escolha outra.',
  senha_fraca: 'A senha precisa ter pelo menos 8 caracteres.',
  muitas_tentativas: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  credenciais: 'E-mail ou senha incorretos.',
  email_nao_confirmado: 'Falta confirmar seu e-mail. Enviamos um novo código.',
  codigo_invalido: 'Código incorreto ou vencido. Confira o e-mail ou peça outro.',
  nao_autenticado: 'Sua sessão terminou. Entre de novo.',
  sem_permissao: 'Sua conta não tem permissão para isso.',
  proprio_papel: 'Ninguém pode mudar o próprio papel.',
  usuario_inexistente: 'Essa conta não existe mais.',
  sem_conexao: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
  falha: 'Algo deu errado. Tente de novo em instantes.',
};

const CONHECIDOS = new Set<string>(Object.keys(MENSAGEM_ERRO));

export const codigoValido = (c: unknown): CodigoErro =>
  typeof c === 'string' && CONHECIDOS.has(c) ? (c as CodigoErro) : 'falha';

/** Nome de cada papel na tela. */
export const ROTULO_PAPEL: Record<Papel, string> = { aluno: 'Aluno', professor: 'Professor', admin: 'Admin' };
