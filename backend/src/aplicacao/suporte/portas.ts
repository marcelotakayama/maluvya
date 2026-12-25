import type { Papel } from '../../dominio/papeis/regras.ts';
import type { Alteracao, Categoria, Filtros, Prioridade, Sinal, Situacao, StatusChamado } from '../../dominio/suporte/regras.ts';

export type AnexoGuardado = { id: string; nome: string; tipo: string; tamanho: number; caminho: string };

export type Chamado = {
  id: string;
  numero: number;
  categoria: Categoria;
  assunto: string;
  status: StatusChamado;
  novidade: boolean;
  criadoEm: string;
  atualizadoEm: string;
};
export type Mensagem = { id: string; doAtendimento: boolean; texto: string; anexos: AnexoGuardado[]; em: string };
export type ChamadoAberto = Chamado & { mensagens: Mensagem[] };

export type ChamadoAdmin = Omit<Chamado, 'novidade'> & {
  prioridade: Prioridade;
  responsavel: string | null;
  suspeito: boolean;
  sinais: Sinal[];
  nome: string;
  email: string;
  papel: Papel;
};
export type ChamadoAdminAberto = ChamadoAdmin & {
  contexto: string;
  mensagens: (Mensagem & { interna: boolean; autor: string | null })[];
  pessoa: { id: string; desde: string; chamados: number; spam: number; bloqueadaAte: string | null };
};
export type FiltroSalvo = { id: string; nome: string; filtros: Filtros };

export type NovaMensagem = {
  id: string;
  chamadoId: string;
  autorId: string;
  texto: string;
  anexos: string[];
  doAtendimento: boolean;
  interna: boolean;
};
export type NovoChamado = {
  id: string;
  usuarioId: string;
  categoria: Categoria;
  assunto: string;
  contexto: string;
  impressao: string;
  sinais: Sinal[];
  suspeito: boolean;
};

/** Porta para os chamados (Postgres). O que a pessoa lê passa pela RLS; o resto é decidido nos casos de uso. */
export type RepoSuporte = {
  /** Roda `fn` com os pedidos da mesma pessoa em fila: rajada em paralelo não fura os limites. */
  emFila<T>(usuarioId: string, fn: (repo: RepoSuporte) => Promise<T>): Promise<T>;

  // Da pessoa
  listar(usuarioId: string): Promise<Chamado[]>;
  /** O chamado sem as notas internas; null se não é dela. */
  ler(usuarioId: string, id: string): Promise<ChamadoAberto | null>;
  marcarVisto(id: string): Promise<void>;
  /** De quem é; null = não existe. */
  donoDe(id: string): Promise<string | null>;
  situacao(usuarioId: string, impressao: string): Promise<Situacao>;
  mensagensNaHora(usuarioId: string): Promise<number>;

  // Escrita
  criar(c: NovoChamado): Promise<void>;
  /** Acrescenta a mensagem e prende os anexos. false = o id já existe (pedido repetido). */
  acrescentar(m: NovaMensagem): Promise<boolean>;
  /** `novidade`: avisa a pessoa. `mexeu`: conta como atividade no chamado. */
  /** `assumeId`: vira responsável só se o chamado ainda não tiver um na hora de gravar. */
  alterar(
    id: string,
    m: Omit<Alteracao, 'responsavel'> & { responsavelId?: string | null; assumeId?: string; novidade?: boolean; mexeu?: boolean },
  ): Promise<void>;

  // Anexos
  anexosNoDia(usuarioId: string): Promise<number>;
  guardarAnexo(usuarioId: string, a: AnexoGuardado): Promise<void>;
  /** Os que a pessoa enviou e ainda não usou, entre `ids`. */
  anexosLivres(usuarioId: string, ids: string[]): Promise<AnexoGuardado[]>;
  arquivosParaApagar(limite: number): Promise<string[]>;
  /** Os recentes voltam para mais uma rodada: alguém ainda pode ter o endereço para enviar de novo. */
  arquivosApagados(caminhos: string[]): Promise<void>;

  // Atendimento
  pendentes(): Promise<{ chamados: number; suspeitos: number }>;
  atendimento(adminId: string, f: Filtros, limite: number, deslocamento: number): Promise<ChamadoAdmin[]>;
  contagem(): Promise<Record<StatusChamado, number>>;
  lerComoAdmin(id: string): Promise<ChamadoAdminAberto | null>;
  /** Suspende por `dias` (0 = libera). `porId` null = automático. */
  bloquear(usuarioId: string, dias: number, porId: string | null): Promise<void>;
  filtros(adminId: string): Promise<FiltroSalvo[]>;
  /** false = o id é de outro admin. */
  salvarFiltro(adminId: string, f: FiltroSalvo): Promise<boolean>;
  excluirFiltro(adminId: string, id: string): Promise<void>;
};

/** Porta para os arquivos (Storage). Os endereços valem por pouco tempo. */
export type Armazem = {
  /** Endereço para a pessoa enviar o arquivo direto (PUT), uma vez só. null = serviço fora do ar. */
  linkDeEnvio(caminho: string): Promise<string | null>;
  /** Tamanho real e primeiros bytes; null se o arquivo não chegou. */
  conferir(caminho: string, bytes: number): Promise<{ tamanho: number; comeco: Uint8Array } | null>;
  /** Endereços de leitura, na ordem de `caminhos`; null no que não existir. */
  links(caminhos: string[]): Promise<(string | null)[]>;
  /** true = apagados (ou já não existiam). */
  apagar(caminhos: string[]): Promise<boolean>;
};

/** `armazem` null: anexos desligados (sem a chave secreta do Supabase). */
export type DepsSuporte = { suporte: RepoSuporte; armazem: Armazem | null };
