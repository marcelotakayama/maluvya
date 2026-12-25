// Erros e respostas que valem para todas as rotas.

export type RotaSistema = '/saude';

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
  /** Admin sem a verificação em duas etapas nesta sessão (403). */
  | 'segundo_fator'
  /** Ninguém troca o próprio papel (400). */
  | 'proprio_papel'
  /** Alvo de uma ação de admin que não existe (404). */
  | 'usuario_inexistente'
  /** O único admin não pode excluir a própria conta (409). */
  | 'ultimo_admin'
  /** A conta já tem o máximo de sequências (409). */
  | 'limite_sequencias'
  /** A conta já tem o máximo de favoritos (409). */
  | 'limite_favoritos'
  /** A conta já tem o máximo de anotações (409). */
  | 'limite_anotacoes'
  /** O item pedido não existe ou não é de quem pede (404). */
  | 'inexistente'
  /** Mudou depois que a tela carregou: recarregue antes de decidir (409). */
  | 'desatualizado'
  /** Chamados demais abertos ou no mesmo dia (429). */
  | 'limite_chamados'
  /** Já há um chamado igual em andamento (409). */
  | 'chamado_repetido'
  /** Chamado encerrado não recebe mais mensagem (409). */
  | 'chamado_encerrado'
  /** Atendimento suspenso para esta conta, por abuso (403). */
  | 'suporte_bloqueado'
  /** Arquivos demais no mesmo dia (429). */
  | 'limite_anexos'
  /** O serviço de arquivos não está configurado ou não respondeu (503). */
  | 'anexos_indisponiveis'
  | 'falha';

/** Erros da porta de entrada, fora das regras (rota, método, origem, servidor). */
export type CodigoErroHttp = 'nao_encontrado' | 'metodo' | 'origem';

export type ErroApi = {
  erro: CodigoErro | CodigoErroHttp;
  /** Em `dados_invalidos`: a mensagem de cada campo, pronta para a tela, no idioma do `Accept-Language` (pt, en ou es). */
  campos?: Record<string, string>;
};

export type RespostaOk = { ok: true };

export type RespostaSaude = { ok: boolean };

export type PedidoId = { id: string };
