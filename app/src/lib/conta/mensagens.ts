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
  segundo_fator: 'Confirme a verificação em duas etapas para continuar.',
  proprio_papel: 'Ninguém pode mudar o próprio papel.',
  usuario_inexistente: 'Essa conta não existe mais.',
  ultimo_admin: 'Você é o único admin. Passe o papel para outra pessoa antes de excluir a conta.',
  limite_favoritos: 'Você chegou ao limite de favoritos. Tire algum para marcar outro.',
  limite_sequencias: 'Você chegou ao limite de sequências. Exclua uma que não usa mais para criar outra.',
  limite_anotacoes: 'Você chegou ao limite de anotações. Apague alguma para guardar outra.',
  inexistente: 'Não encontramos esse item. Ele pode ter sido excluído.',
  desatualizado: 'Isso mudou depois que você abriu a tela. Confira de novo antes de decidir.',
  limite_chamados: 'Você já abriu muitos chamados. Acompanhe os que estão em andamento ou tente de novo amanhã.',
  chamado_repetido: 'Você já tem um chamado igual em andamento. Acompanhe por ele.',
  chamado_encerrado: 'Este chamado foi encerrado. Se ainda precisar, abra outro.',
  suporte_bloqueado: 'O atendimento está suspenso para a sua conta por uso indevido.',
  limite_anexos: 'Você já enviou muitos arquivos hoje. Tente de novo amanhã.',
  anexos_indisponiveis: 'Não foi possível receber arquivos agora. Você pode enviar sem anexos.',
  sem_conexao: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
  falha: 'Algo deu errado. Tente de novo em instantes.',
};

const CONHECIDOS = new Set<string>(Object.keys(MENSAGEM_ERRO));

export const codigoValido = (c: unknown): CodigoErro => (typeof c === 'string' && CONHECIDOS.has(c) ? (c as CodigoErro) : 'falha');

/** Nome de cada papel na tela. */
export const ROTULO_PAPEL: Record<Papel, string> = { aluno: 'Aluno', professor: 'Professor', admin: 'Admin' };
