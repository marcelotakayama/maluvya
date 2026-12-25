// Fábrica de dados de teste, como o ExMachina: `criarUsuario(tx, { nome: 'Bia' })`.
import type postgres from 'postgres';
import type { NovoFator, Perfil, Sessao, Usuario } from '../../src/aplicacao/contas/index.ts';
import type { DadosSequencia, Sequencia } from '../../src/aplicacao/sequencias/index.ts';
import type { DadosPublicacao, Publicacao } from '../../src/aplicacao/publicacoes/index.ts';
import type { AnexoGuardado, ChamadoAberto, ChamadoAdminAberto } from '../../src/aplicacao/suporte/index.ts';
import type { Situacao } from '../../src/dominio/suporte/regras.ts';
import type { MeuPerfil } from '../../src/aplicacao/perfis/index.ts';
import type { Pratica } from '../../src/aplicacao/praticas/index.ts';
import type { UsuarioListado } from '../../src/aplicacao/papeis/index.ts';
import { VERSAO_PRIVACIDADE, VERSAO_TERMOS } from '../../src/dominio/contas/regras.ts';

let n = 0;
const unico = () => `${Date.now().toString(36)}${(n++).toString(36)}`;

export const emailNovo = (prefixo = 'pessoa') => `${prefixo}-${unico()}@example.com`;

/** Usuário no banco: o trigger de cadastro cria o perfil e os consentimentos. */
export async function criarUsuario(
  tx: postgres.TransactionSql,
  attrs: { nome?: string; email?: string } = {},
): Promise<Usuario & { nome: string }> {
  const nome = attrs.nome ?? 'Ana Teste';
  const email = attrs.email ?? emailNovo();
  const meta = { nome, maior_de_idade: true, termos_versao: VERSAO_TERMOS, privacidade_versao: VERSAO_PRIVACIDADE };
  const [u] = await tx<{ id: string }[]>`
    insert into auth.users (id, email, raw_user_meta_data)
    values (gen_random_uuid(), ${email}, ${tx.json(meta)})
    returning id`;
  return { id: u!.id, email, nome, fatorId: null, forte: false };
}

/** Por padrão, com as duas etapas feitas: só os testes delas mudam isso. */
export const usuario = (attrs: Partial<Usuario> = {}): Usuario => ({
  id: '00000000-0000-4000-8000-000000000001',
  email: 'ana@example.com',
  fatorId: '00000000-0000-4000-8000-0000000000fa',
  forte: true,
  ...attrs,
});

export const novoFator = (): NovoFator => ({
  fatorId: '00000000-0000-4000-8000-0000000000fb',
  segredo: 'ABC',
  uri: 'otpauth://totp/x',
  qr: '<svg/>',
});

export const sessao = (attrs: Partial<Sessao> = {}): Sessao => ({
  acesso: `acesso-${unico()}`,
  renovacao: `renovacao-${unico()}`,
  expiraEm: 3600,
  usuario: usuario(),
  ...attrs,
});

export const perfil = (attrs: Partial<Perfil> = {}): Perfil => ({
  nome: 'Ana Teste',
  preferencias: { versao: 1 },
  papel: 'aluno',
  ...attrs,
});

export const dadosCadastro = (attrs: Record<string, unknown> = {}) => ({
  nome: 'Ana Teste',
  email: 'ana@example.com',
  senha: 'uma frase bem longa',
  maiorDeIdade: true,
  aceite: true,
  ...attrs,
});

export const usuarioListado = (attrs: Partial<UsuarioListado> = {}): UsuarioListado => ({
  id: '00000000-0000-4000-8000-000000000002',
  email: 'bia@example.com',
  nome: 'Bia',
  papel: 'aluno',
  criadoEm: '2026-12-21T00:00:00.000Z',
  confirmado: true,
  ...attrs,
});

/** Sequência com id novo a cada chamada. */
export const dadosSequencia = (attrs: Partial<DadosSequencia> = {}): DadosSequencia => ({
  id: crypto.randomUUID(),
  nome: 'Depois do treino de perna',
  itens: [
    { pose: 'gato', duracao: 30 },
    { pose: 'arco', duracao: null },
  ],
  descanso: 10,
  ...attrs,
});

export const dadosPublicacao = (attrs: Partial<DadosPublicacao> = {}): DadosPublicacao => ({
  ...dadosSequencia(),
  descricao: 'Para fazer sentado, no trabalho.',
  ...attrs,
});

export const publicacao = (attrs: Partial<Publicacao> = {}): Publicacao => ({
  ...dadosPublicacao(),
  autor: 'Paula Prof',
  status: 'em_analise',
  versao: 1,
  mensagem: null,
  noAr: false,
  enviadaEm: '2026-12-25T00:00:00.000Z',
  ...attrs,
});

export const pedidoChamado = (attrs: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  categoria: 'erro',
  assunto: 'O app travou',
  descricao: 'O app fechou sozinho quando abri a postura do gato.',
  anexos: [] as string[],
  contexto: 'Android 16 · app 1.0.0',
  ...attrs,
});

export const chamado = (attrs: Partial<ChamadoAberto> = {}): ChamadoAberto => ({
  id: crypto.randomUUID(),
  numero: 1001,
  categoria: 'erro',
  assunto: 'O app travou',
  status: 'aberto',
  novidade: false,
  criadoEm: '2026-12-25T00:00:00.000Z',
  atualizadoEm: '2026-12-25T00:00:00.000Z',
  mensagens: [],
  ...attrs,
});

export const chamadoAdmin = (attrs: Partial<ChamadoAdminAberto> = {}): ChamadoAdminAberto => {
  const { id, numero, categoria, assunto, status, criadoEm, atualizadoEm } = chamado();
  return {
    id,
    numero,
    categoria,
    assunto,
    status,
    criadoEm,
    atualizadoEm,
    prioridade: 'normal',
    responsavel: null,
    suspeito: false,
    sinais: [],
    nome: 'Ana Teste',
    email: 'ana@example.com',
    papel: 'aluno',
    contexto: '',
    mensagens: [],
    pessoa: { id: usuario().id, desde: '2026-12-01T00:00:00.000Z', chamados: 1, spam: 0, bloqueadaAte: null },
    ...attrs,
  };
};

export const situacao = (attrs: Partial<Situacao> = {}): Situacao => ({
  bloqueado: false,
  emAndamento: 0,
  ultimas24h: 0,
  repetido: false,
  iguaisDeOutros: 0,
  spam: 0,
  horasDeConta: 500,
  ...attrs,
});

export const anexo = (attrs: Partial<AnexoGuardado> = {}): AnexoGuardado => ({
  id: crypto.randomUUID(),
  nome: 'tela.png',
  tipo: 'image/png',
  tamanho: 20,
  caminho: crypto.randomUUID(),
  ...attrs,
});

/** Começo de um PNG de verdade. */
export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);

export const sequencia = (attrs: Partial<Sequencia> = {}): Sequencia => ({
  ...dadosSequencia(),
  atualizadaEm: '2026-12-24T00:00:00.000Z',
  link: null,
  ...attrs,
});

/** Prática de hoje, com id novo a cada chamada. */
export const pratica = (attrs: Partial<Pratica> = {}): Pratica => ({
  id: crypto.randomUUID(),
  tipo: 'postura',
  alvo: 'gato',
  nome: 'Gato',
  dia: new Date().toISOString().slice(0, 10),
  segundos: 60,
  posturas: 1,
  ...attrs,
});

export const meuPerfil = (attrs: Partial<MeuPerfil> = {}): MeuPerfil => ({
  id: '00000000-0000-4000-8000-0000000000c1',
  nome: 'Paula',
  apresentacao: 'Dou aulas de yoga.',
  visivel: true,
  oculto: false,
  ...attrs,
});
