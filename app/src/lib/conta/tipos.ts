import type {
  CodigoErro as CodigoErroApi,
  Papel,
  Perfil,
  PedidoCadastro,
  RespostaSessao,
  SituacaoDuasEtapas,
  Tokens,
} from '@maluvya/contrato';

export type { Papel, Perfil, RespostaSessao, SituacaoDuasEtapas, Tokens };

export type EstadoConta =
  /** Endereço da API não configurado (.env): sem ele ninguém entra. */
  | { status: 'indisponivel' }
  | { status: 'carregando' }
  /** A API não respondeu: não dá para saber se há sessão. */
  | { status: 'sem_servidor' }
  /** `saiu`: estava logado e saiu agora, então não há página pedida para voltar. */
  | { status: 'anonimo'; saiu?: boolean }
  | { status: 'logado'; email: string; perfil: Perfil | null; aceitePendente: boolean; duasEtapas: SituacaoDuasEtapas };

/** Códigos do contrato da API, mais `sem_conexao`, do próprio app (a API nem respondeu). */
export type CodigoErro = CodigoErroApi | 'sem_conexao';

/** Falha da API: o código e, em dados inválidos, a mensagem de cada campo (já no idioma da tela). */
export type Falha = { ok: false; erro: CodigoErro; campos?: Record<string, string> };

export type Resultado = { ok: true } | Falha;

/** O que a tela manda; quem valida é a API. */
export type DadosCadastro = PedidoCadastro;
