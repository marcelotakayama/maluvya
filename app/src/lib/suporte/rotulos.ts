import type { CategoriaChamado, PrioridadeChamado, SinalChamado, StatusChamado } from '@maluvya/contrato';
import { cor } from '@/theme/tokens';
import { localeDaTela, t } from '@/lib/idioma';

export const ROTULO_CATEGORIA: Record<CategoriaChamado, string> = {
  erro: 'Erro no app',
  duvida: 'Dúvida',
  sugestao: 'Sugestão',
  conta: 'Minha conta',
  conteudo: 'Postura ou conteúdo',
  contato: 'Entrar em contato',
};

/** Como a pessoa lê. */
export const ROTULO_STATUS: Record<StatusChamado, string> = {
  aberto: 'Aberto',
  em_atendimento: 'Em atendimento',
  aguardando: 'Esperando sua resposta',
  resolvido: 'Resolvido',
  encerrado: 'Encerrado',
  spam: 'Spam',
};
/** Como o admin lê. */
export const ROTULO_STATUS_ADMIN: Record<StatusChamado, string> = { ...ROTULO_STATUS, aguardando: 'Esperando a pessoa' };

export const fundoDoStatus = (s: StatusChamado): string => FUNDO_STATUS()[s];
const FUNDO_STATUS = (): Record<StatusChamado, string> => ({
  aberto: cor.pele,
  em_atendimento: cor.azulClaro,
  aguardando: cor.lilas,
  resolvido: cor.regata,
  encerrado: cor.folha,
  spam: cor.bochecha,
});

export const ROTULO_PRIORIDADE: Record<PrioridadeChamado, string> = { baixa: 'Baixa', normal: 'Normal', alta: 'Alta', urgente: 'Urgente' };
export const fundoDaPrioridade = (p: PrioridadeChamado): string => FUNDO_PRIORIDADE()[p];
const FUNDO_PRIORIDADE = (): Record<PrioridadeChamado, string> => ({
  baixa: cor.folha,
  normal: cor.folha,
  alta: cor.pele,
  urgente: cor.bochecha,
});

export const TEXTO_SINAL: Record<SinalChamado, string> = {
  links: 'Tem vários links',
  repetido: 'Outra pessoa mandou o mesmo texto',
  historico: 'A conta já teve chamado marcado como spam',
  conta_nova: 'Conta criada há menos de uma hora',
  gritado: 'Escrito quase todo em maiúsculas',
  rajada: 'Vários chamados em 24 horas',
};

export const chavesDe = <K extends string>(rotulos: Record<K, string>) => Object.keys(rotulos) as K[];

export const quando = (iso: string) =>
  new Date(iso).toLocaleString(localeDaTela(), { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

export const tamanhoLegivel = (bytes: number) =>
  bytes < 1024 * 1024
    ? t('{n} KB', { n: Math.max(1, Math.round(bytes / 1024)) })
    : t('{n} MB', { n: (bytes / 1024 / 1024).toLocaleString(localeDaTela(), { maximumFractionDigits: 1 }) });
