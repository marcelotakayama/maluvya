// Central de atendimento.
import type { Papel } from './contas.ts';

export type RotaSuporte =
  '/suporte/chamados' | '/suporte/chamado' | '/suporte/anexos' | '/suporte/abrir' | '/suporte/responder' | '/suporte/resolver';

export type CategoriaChamado = 'erro' | 'duvida' | 'sugestao' | 'conta' | 'conteudo' | 'contato';

export type StatusChamado = 'aberto' | 'em_atendimento' | 'aguardando' | 'resolvido' | 'encerrado' | 'spam';

export type PrioridadeChamado = 'baixa' | 'normal' | 'alta' | 'urgente';

/** `url`: link temporário; null se o arquivo não está disponível. */
export type Anexo = { id: string; nome: string; tipo: string; tamanho: number; url: string | null };

/** Chamado na lista da pessoa. Spam aparece para ela como encerrado. */
export type ResumoChamado = {
  id: string;
  numero: number;
  categoria: CategoriaChamado;
  assunto: string;
  status: Exclude<StatusChamado, 'spam'>;
  /** Há resposta que ela ainda não viu. */
  novidade: boolean;
  criadoEm: string;
  atualizadoEm: string;
};

export type MensagemChamado = { id: string; doAtendimento: boolean; texto: string; anexos: Anexo[]; em: string };

export type RespostaChamados = { chamados: ResumoChamado[] };

export type RespostaChamado = { chamado: ResumoChamado & { mensagens: MensagemChamado[] } };

export type PedidoAnexo = { nome: string; tipo: string; tamanho: number };

export type RespostaAnexo = { id: string; url: string };

/** `id`: UUID criado pelo app. `contexto`: aparelho e versão do app. */
export type PedidoAbrirChamado = {
  id: string;
  categoria: CategoriaChamado;
  assunto: string;
  descricao: string;
  anexos: string[];
  contexto: string;
};

export type PedidoResponderChamado = { id: string; chamadoId: string; texto: string; anexos: string[] };

/** Por que um chamado foi marcado como suspeito. */
export type SinalChamado = 'links' | 'repetido' | 'historico' | 'conta_nova' | 'gritado' | 'rajada';

export type FiltrosChamados = {
  /** Vazio = todos. */
  status: StatusChamado[];
  categoria: CategoriaChamado[];
  prioridade: PrioridadeChamado[];
  responsavel: 'todos' | 'eu' | 'ninguem';
  suspeitos: boolean;
  /** Número, assunto, nome ou e-mail. */
  busca: string;
  ordem: 'recentes' | 'antigos' | 'prioridade';
};

export type FiltroSalvo = { id: string; nome: string; filtros: FiltrosChamados };

export type RespostaFiltros = { filtros: FiltroSalvo[] };

export type ChamadoAdmin = Omit<ResumoChamado, 'status' | 'novidade'> & {
  status: StatusChamado;
  prioridade: PrioridadeChamado;
  responsavel: string | null;
  suspeito: boolean;
  sinais: SinalChamado[];
  nome: string;
  email: string;
  papel: Papel;
};

export type RespostaAtendimento = {
  chamados: ChamadoAdmin[];
  pagina: number;
  temMais: boolean;
  /** Quantos chamados há em cada status, sem os filtros. */
  contagem: Record<StatusChamado, number>;
};

export type RespostaChamadoAdmin = {
  chamado: ChamadoAdmin & {
    contexto: string;
    mensagens: (MensagemChamado & { interna: boolean; autor: string | null })[];
    pessoa: { id: string; desde: string; chamados: number; spam: number; bloqueadaAte: string | null };
  };
};

/** Sem `status`, uma resposta deixa o chamado esperando a pessoa; nota interna não muda nada. */
export type PedidoAtender = PedidoResponderChamado & { interna: boolean; status?: StatusChamado };

export type PedidoAlterarChamado = {
  id: string;
  status?: StatusChamado;
  categoria?: CategoriaChamado;
  prioridade?: PrioridadeChamado;
  responsavel?: 'eu' | 'ninguem';
  /** false = o admin conferiu e não é abuso. */
  suspeito?: false;
};

export type PedidoBloquear = { usuarioId: string; bloquear: boolean };
