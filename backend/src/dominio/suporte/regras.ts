import { z } from 'zod';
import type { Falha } from '../compartilhado/erros.ts';
import { hashHex } from '../compartilhado/cripto.ts';
import { temPapel, type Papel } from '../papeis/regras.ts';

export const CATEGORIAS = ['erro', 'duvida', 'sugestao', 'conta', 'conteudo', 'contato'] as const;
export const STATUS_CHAMADO = ['aberto', 'em_atendimento', 'aguardando', 'resolvido', 'encerrado', 'spam'] as const;
export const PRIORIDADES = ['baixa', 'normal', 'alta', 'urgente'] as const;
export type Categoria = (typeof CATEGORIAS)[number];
export type StatusChamado = (typeof STATUS_CHAMADO)[number];
export type Prioridade = (typeof PRIORIDADES)[number];

// ---------------------------------------------------------------------------
// Limites contra abuso
// ---------------------------------------------------------------------------
/** Chamados em andamento ao mesmo tempo, por pessoa. */
export const MAX_ABERTOS = 5;
/** Chamados novos por pessoa em 24 horas. */
export const MAX_POR_DIA = 5;
/** Os dois limites acima para professor e admin, que relatam ajustes nas posturas. */
export const MAX_DA_EQUIPE = 30;
/** Mensagens da pessoa por hora, somando todos os chamados. */
export const MAX_MENSAGENS_HORA = 20;
/** Arquivos enviados por pessoa em 24 horas. */
export const MAX_ANEXOS_DIA = 20;
export const MAX_ANEXOS_MENSAGEM = 5;
/** Chamados marcados como spam, em 90 dias, que suspendem o atendimento. */
export const SPAM_PARA_BLOQUEAR = 3;
export const DIAS_DE_BLOQUEIO = 30;
/** Chamados por página no atendimento. */
export const CHAMADOS_POR_PAGINA = 20;
export const MAX_FILTROS = 20;

const EM_ANDAMENTO: readonly StatusChamado[] = ['aberto', 'em_atendimento', 'aguardando'];
export const emAndamento = (s: StatusChamado): boolean => EM_ANDAMENTO.includes(s);

// ---------------------------------------------------------------------------
// Texto
// ---------------------------------------------------------------------------
const normalizar = (texto: string): string =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Barra o que claramente não é um relato: letras repetidas ou uma palavra só. */
export function temConteudo(texto: string): boolean {
  if (/(.)\1{9,}/u.test(texto.replace(/\s/g, ''))) return false;
  const palavras = new Set(
    normalizar(texto)
      .split(' ')
      .filter((p) => /\p{L}{2,}/u.test(p)),
  );
  return palavras.size >= 3;
}

/** Marca do texto: iguais mesmo com outra pontuação, acento ou maiúsculas. */
export const impressaoDoTexto = (texto: string): Promise<string> => hashHex('SHA-256', normalizar(texto));

// ---------------------------------------------------------------------------
// Anexos
// ---------------------------------------------------------------------------
const MB = 1024 * 1024;
/** Tipos aceitos e tamanho máximo. Sem HTML nem SVG, que rodam script ao abrir. */
export const TIPOS_ANEXO: Record<string, number> = {
  'image/jpeg': 10 * MB,
  'image/png': 10 * MB,
  'image/webp': 10 * MB,
  'image/gif': 10 * MB,
  'application/pdf': 10 * MB,
  'video/mp4': 50 * MB,
  'video/quicktime': 50 * MB,
  'video/webm': 50 * MB,
};
/** Bytes do começo do arquivo que bastam para saber o que ele é. */
export const BYTES_DO_COMECO = 16;

/** O conteúdo é mesmo do tipo declarado? O nome e o tipo quem manda é a pessoa; os primeiros bytes, não. */
export function conteudoConfere(tipo: string, comeco: Uint8Array): boolean {
  const texto = String.fromCharCode(...comeco);
  switch (tipo) {
    case 'image/jpeg':
      return texto.startsWith('\xFF\xD8\xFF');
    case 'image/png':
      return texto.startsWith('\x89PNG\r\n\x1A\n');
    case 'image/gif':
      return texto.startsWith('GIF8');
    case 'image/webp':
      return texto.startsWith('RIFF') && texto.slice(8, 12) === 'WEBP';
    case 'application/pdf':
      return texto.startsWith('%PDF-');
    case 'video/webm':
      return texto.startsWith('\x1A\x45\xDF\xA3');
    case 'video/mp4':
    case 'video/quicktime':
      return ['ftyp', 'moov', 'mdat', 'wide', 'free'].includes(texto.slice(4, 8));
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// Entradas
// ---------------------------------------------------------------------------
const idDe = (erro: string) => z.uuid({ error: erro });
const idChamado = idDe('Chamado inválido.');
const POUCO = 'Conte com um pouco mais de detalhe o que aconteceu.';
const anexos = z
  .array(idDe('Anexo inválido.'), { error: 'Anexos inválidos.' })
  .max(MAX_ANEXOS_MENSAGEM, `Envie até ${MAX_ANEXOS_MENSAGEM} arquivos por mensagem.`)
  .default([]);
const mensagem = z.string({ error: 'Escreva a mensagem.' }).trim().min(1, 'Escreva a mensagem.').max(4000, 'Use até 4000 caracteres.');
const status = z.enum(STATUS_CHAMADO, { error: 'Situação inválida.' });
const categoria = z.enum(CATEGORIAS, { error: 'Escolha o tipo do chamado.' });
const prioridade = z.enum(PRIORIDADES, { error: 'Prioridade inválida.' });

/** Lista que vem separada por vírgula na URL ou como lista no JSON. */
const lista = <T extends z.ZodType>(item: T) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.split(',').filter(Boolean) : v),
    z.array(item, { error: 'Filtro inválido.' }).max(10).default([]),
  );

const filtros = z.object({
  status: lista(status),
  categoria: lista(categoria),
  prioridade: lista(prioridade),
  responsavel: z.enum(['todos', 'eu', 'ninguem'], { error: 'Filtro inválido.' }).default('todos'),
  suspeitos: z.preprocess(
    (v) => (v === 'true' ? true : v === 'false' ? false : v),
    z.boolean({ error: 'Filtro inválido.' }).default(false),
  ),
  busca: z.string({ error: 'Busca inválida.' }).trim().max(100, 'Busca longa demais.').default(''),
  ordem: z.enum(['recentes', 'antigos', 'prioridade'], { error: 'Ordem inválida.' }).default('recentes'),
});
export type Filtros = z.infer<typeof filtros>;

const comId = z.object({ id: idChamado });
const resposta = z.object({ id: idDe('Mensagem inválida.'), chamadoId: idChamado, texto: mensagem, anexos });

export const esquemasSuporte = {
  comId,
  abrir: z.object({
    id: idChamado,
    categoria,
    assunto: z
      .string({ error: 'Resuma o assunto.' })
      .trim()
      .min(5, 'Resuma o assunto em algumas palavras.')
      .max(120, 'Use até 120 caracteres.'),
    descricao: z.string({ error: POUCO }).trim().min(20, POUCO).max(4000, 'Use até 4000 caracteres.').refine(temConteudo, POUCO),
    anexos,
    contexto: z.string({ error: 'Contexto inválido.' }).trim().max(200, 'Contexto inválido.').default(''),
  }),
  responder: resposta,
  anexo: z
    .object({
      nome: z
        .string({ error: 'Arquivo sem nome.' })
        .trim()
        .min(1, 'Arquivo sem nome.')
        .transform((n) => n.slice(-150)),
      tipo: z.string({ error: 'Tipo de arquivo inválido.' }),
      tamanho: z.int({ error: 'Arquivo vazio.' }).min(1, 'Arquivo vazio.'),
    })
    .superRefine((a, ctx) => {
      const max = Object.hasOwn(TIPOS_ANEXO, a.tipo) ? TIPOS_ANEXO[a.tipo]! : null;
      if (max === null)
        ctx.addIssue({ code: 'custom', path: ['anexos'], message: 'Envie imagem (JPG, PNG, WebP, GIF), vídeo (MP4, MOV, WebM) ou PDF.' });
      else if (a.tamanho > max) ctx.addIssue({ code: 'custom', path: ['anexos'], message: `Esse arquivo passa de ${max / MB} MB.` });
    }),
  atender: resposta.extend({ interna: z.boolean({ error: 'Diga se a nota é interna.' }), status: status.optional() }),
  alterar: comId.extend({
    status: status.optional(),
    categoria: categoria.optional(),
    prioridade: prioridade.optional(),
    responsavel: z.enum(['eu', 'ninguem'], { error: 'Responsável inválido.' }).optional(),
    suspeito: z.literal(false, { error: 'Valor inválido.' }).optional(),
  }),
  bloquear: z.object({ usuarioId: idDe('Usuário inválido.'), bloquear: z.boolean({ error: 'Valor inválido.' }) }),
  listar: filtros.extend({
    pagina: z.coerce
      .number({ error: 'Página inválida.' })
      .int('Página inválida.')
      .min(1, 'Página inválida.')
      .max(10_000, 'Página inválida.')
      .default(1),
  }),
  filtro: z.object({
    id: idDe('Filtro inválido.'),
    nome: z.string({ error: 'Dê um nome ao filtro.' }).trim().min(1, 'Dê um nome ao filtro.').max(40, 'Use até 40 caracteres.'),
    filtros,
  }),
};
export type Alteracao = Omit<z.infer<typeof esquemasSuporte.alterar>, 'id'>;

// ---------------------------------------------------------------------------
// Quem pode abrir, e o que parece abuso
// ---------------------------------------------------------------------------
/** O que se sabe de quem está abrindo um chamado, na hora do pedido. */
export type Situacao = {
  bloqueado: boolean;
  emAndamento: number;
  ultimas24h: number;
  /** Já tem um chamado em andamento com o mesmo texto. */
  repetido: boolean;
  /** Outras pessoas que mandaram o mesmo texto nos últimos 7 dias. */
  iguaisDeOutros: number;
  /** Chamados dela marcados como spam em 90 dias. */
  spam: number;
  /** Idade da conta. */
  horasDeConta: number;
};

export const maxAbertos = (papel: Papel): number => (temPapel(papel, 'professor') ? MAX_DA_EQUIPE : MAX_ABERTOS);
const maxPorDia = (papel: Papel): number => (temPapel(papel, 'professor') ? MAX_DA_EQUIPE : MAX_POR_DIA);

/** Motivo para recusar um chamado novo, ou null se pode seguir. */
export function motivoParaRecusar(s: Situacao, papel: Papel): Falha | null {
  if (s.bloqueado) return { codigo: 'suporte_bloqueado' };
  if (s.repetido) return { codigo: 'chamado_repetido' };
  if (s.emAndamento >= maxAbertos(papel) || s.ultimas24h >= maxPorDia(papel)) return { codigo: 'limite_chamados' };
  return null;
}

export type Sinal = 'links' | 'repetido' | 'historico' | 'conta_nova' | 'gritado' | 'rajada';
/** Bastam sozinhos; os outros só contam em dupla, porque acontecem com gente de boa-fé. */
const FORTES: readonly Sinal[] = ['links', 'repetido', 'historico'];

/**
 * Sinais de abuso. Nunca recusam o chamado: ele chega marcado, e um admin confere. Recusar por
 * palpite calaria quem tem um problema de verdade.
 */
export function sinaisDeAbuso(texto: string, s: Situacao): Sinal[] {
  const letras = texto.match(/\p{L}/gu)?.length ?? 0;
  const maiusculas = texto.match(/\p{Lu}/gu)?.length ?? 0;
  const achados: Record<Sinal, boolean> = {
    links: (texto.match(/https?:\/\/|www\./gi)?.length ?? 0) >= 3,
    repetido: s.iguaisDeOutros > 0,
    historico: s.spam > 0,
    conta_nova: s.horasDeConta < 1,
    gritado: letras >= 40 && maiusculas / letras > 0.8,
    rajada: s.ultimas24h >= 2,
  };
  return (Object.keys(achados) as Sinal[]).filter((k) => achados[k]);
}

export const ehSuspeito = (sinais: Sinal[]): boolean => sinais.length >= 2 || sinais.some((s) => FORTES.includes(s));

/** Situação do chamado depois que a pessoa escreve; null = encerrado, não recebe mais mensagem. */
export function statusAposResposta(atual: StatusChamado): StatusChamado | null {
  if (atual === 'aguardando') return 'em_atendimento';
  if (atual === 'resolvido') return 'aberto';
  return emAndamento(atual) ? atual : null;
}
