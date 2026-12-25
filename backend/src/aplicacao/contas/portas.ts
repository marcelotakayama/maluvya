import type { Resultado } from '../../dominio/compartilhado/resultado.ts';
import type {
  Consentimento,
  EscopoSaida,
  ErroAuth,
  NovoFator,
  Perfil,
  Preferencias,
  ResultadoExclusao,
  Sessao,
  Usuario,
} from '../../dominio/contas/tipos.ts';
import type { Limites } from '../limites/index.ts';

/** Porta para o serviço de autenticação (implementada pelo adaptador do GoTrue). */
export type PortaAuth = {
  cadastrar(email: string, senha: string, metadados: Record<string, unknown>): Promise<Resultado<null, ErroAuth>>;
  reenviarCodigo(email: string): Promise<Resultado<null, ErroAuth>>;
  /** Manda um código que só prova quem lê o e-mail da conta; confere-se com `verificarCodigo`. */
  enviarCodigoAcesso(email: string): Promise<Resultado<null, ErroAuth>>;
  verificarCodigo(email: string, codigo: string): Promise<Resultado<Sessao, ErroAuth>>;
  /** Manda o código de recuperação. */
  recuperarSenha(email: string): Promise<Resultado<null, ErroAuth>>;
  verificarRecuperacao(email: string, codigo: string): Promise<Resultado<Sessao, ErroAuth>>;
  /** Pede a troca de e-mail: um código vai para o endereço atual e outro para o novo. */
  pedirTrocaEmail(acesso: string, novoEmail: string): Promise<Resultado<null, ErroAuth>>;
  /** Manda ao e-mail atual um código que não serve para nada (ver `trocarEmail`). */
  enviarCodigoIsca(acesso: string): Promise<Resultado<null, ErroAuth>>;
  /** Confere um dos dois códigos. A sessão só vem (não nula) quando os dois lados já confirmaram. */
  confirmarTrocaEmail(email: string, codigo: string): Promise<Resultado<Sessao | null, ErroAuth>>;
  entrarComSenha(email: string, senha: string): Promise<Resultado<Sessao, ErroAuth>>;
  renovar(renovacao: string): Promise<Resultado<Sessao, ErroAuth>>;
  usuarioDoToken(acesso: string): Promise<Resultado<Usuario, ErroAuth>>;
  /** `atual`: a senha de agora, quando quem troca já a confirmou. */
  definirSenha(acesso: string, senha: string, atual?: string): Promise<Resultado<null, ErroAuth>>;
  /** Cria um autenticador, que só vale depois do primeiro código certo. */
  iniciarFator(acesso: string): Promise<Resultado<NovoFator, ErroAuth>>;
  /** Confere o código do autenticador e devolve a sessão da segunda etapa. */
  verificarFator(acesso: string, fatorId: string, codigo: string): Promise<Resultado<Sessao, ErroAuth>>;
  removerFator(acesso: string, fatorId: string): Promise<Resultado<null, ErroAuth>>;
  encerrarSessoes(acesso: string, escopo: EscopoSaida): Promise<Resultado<null, ErroAuth>>;
};

/** Porta para os perfis (implementada no Postgres). */
export type RepoPerfis = {
  ler(usuarioId: string): Promise<Perfil | null>;
  atualizarNome(usuarioId: string, nome: string): Promise<void>;
  /** Muda só as preferências que vieram. */
  mudarPreferencias(usuarioId: string, novas: Preferencias): Promise<void>;
  /** Versões de Termos e Privacidade que a pessoa já aceitou. */
  consentimentos(usuarioId: string): Promise<Consentimento[]>;
  registrarAceite(usuarioId: string, documentos: Consentimento[]): Promise<void>;
  /** Cópia de tudo o que guardamos sobre a pessoa; null se não há conta. */
  exportar(usuarioId: string): Promise<Record<string, unknown> | null>;
  excluir(usuarioId: string): Promise<ResultadoExclusao>;
};

export type VerificadorSenha = {
  /** true se a senha já apareceu em vazamentos. Serviço fora do ar = false (proteção, não bloqueio). */
  vazada(senha: string): Promise<boolean>;
};

/** Tudo de que os casos de uso de contas precisam, injetado pela composição. */
export type DepsContas = {
  auth: PortaAuth;
  perfis: RepoPerfis;
  limites: Limites;
  senhas: VerificadorSenha;
  /** Rede de quem pede (ver `redeDoIp`). */
  ip: string;
  /** Tentativas por conta e rede: quem erra trava só a si mesmo. */
  limiteEmail: number;
  /** Tentativas por conta, somando todas as redes: segura a adivinhação espalhada por muitos IPs. */
  limiteConta: number;
  /** Duração mínima, em ms, das respostas que mandam e-mail: o tempo não conta se a conta existe. */
  tempoDeEnvio: number;
};
