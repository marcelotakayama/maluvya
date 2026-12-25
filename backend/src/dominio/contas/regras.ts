import { z } from 'zod';
import { falha, ok } from '../compartilhado/resultado.ts';
import type { CodigoErro, Consentimento, ErroAuth, Idioma, ResultadoConta, SituacaoFator, Usuario } from './tipos.ts';

/**
 * Versão vigente dos Termos e da Política de Privacidade (AAAA-MM-DD). Os textos ficam em
 * content/src/legal.ts, e um teste confere que as versões batem. Mudar aqui pede novo aceite.
 */
export const VERSAO_TERMOS = '2026-12-26';
export const VERSAO_PRIVACIDADE = '2026-12-26';

export const DOCUMENTOS_VIGENTES: Consentimento[] = [
  { documento: 'termos', versao: VERSAO_TERMOS },
  { documento: 'privacidade', versao: VERSAO_PRIVACIDADE },
];

// ---------------------------------------------------------------------------
// Entradas. As mensagens vão para a tela, campo a campo.
// ---------------------------------------------------------------------------
const email = z
  .string({ error: 'Informe o e-mail.' })
  .trim()
  .toLowerCase()
  .min(1, 'Informe o e-mail.')
  .max(254, 'E-mail longo demais.')
  .pipe(z.email('Esse e-mail não parece válido.'));
const nome = z.string({ error: 'Informe seu nome.' }).trim().min(1, 'Informe seu nome.').max(80, 'Use até 80 caracteres.');
/** 72: limite do bcrypt. */
const senhaNova = z.string({ error: 'Informe a senha.' }).min(8, 'Use pelo menos 8 caracteres.').max(72, 'Use até 72 caracteres.');
const senhaInformada = z.string({ error: 'Informe a senha.' }).min(1, 'Informe a senha.').max(72, 'Use até 72 caracteres.');

/** Código por e-mail: o `otp_length` de supabase/config.jsonc. */
const codigo = z
  .string({ error: 'Informe o código.' })
  .trim()
  .regex(/^\d{8}$/, 'O código tem 8 números.');

const codigoDoFator = z
  .string({ error: 'Informe o código.' })
  .trim()
  .regex(/^\d{6}$/, 'O código tem 6 números.');

/** Código do aplicativo autenticador; vazio = não informado (só quem ativou as duas etapas precisa). */
const codigoFator = z
  .string({ error: 'Informe o código do aplicativo.' })
  .trim()
  .regex(/^(\d{6})?$/, 'O código tem 6 números.')
  .optional();

/** Respostas possíveis das preferências. As mesmas de content/src/inicio.ts (um teste confere). */
export const OBJETIVOS = ['costas', 'quadril', 'pernas', 'pescoco-e-ombros', 'depois-do-treino', 'na-cadeira'] as const;
export const LUGARES = ['casa', 'trabalho', 'academia'] as const;
export const IDIOMAS = ['pt', 'en', 'es'] as const;
export const TEMPOS = [5, 10, 20] as const;
const OPCAO_INVALIDA = { error: 'Escolha uma das opções.' };
const idioma = z.enum(IDIOMAS, OPCAO_INVALIDA).optional();

export const esquemas = {
  cadastro: z.object({
    nome,
    email,
    senha: senhaNova,
    maiorDeIdade: z.literal(true, { error: 'A conta é só para quem tem 18 anos ou mais.' }),
    aceite: z.literal(true, { error: 'Para criar a conta, aceite os Termos e a Política de Privacidade.' }),
    /** O da tela: o código já chega nele. */
    idioma,
  }),
  reenviar: z.object({ email }),
  // Quem confirma o código manda a senha (e o nome, vindo do cadastro): a conta confirmada
  // fica com os dados de quem provou ter o e-mail, não de quem se cadastrou primeiro.
  verificar: z.object({
    email,
    codigo,
    senha: senhaInformada,
    nome: nome.optional(),
  }),
  entrar: z.object({ email, senha: senhaInformada }),
  renovar: z.object({ renovacao: z.string().min(1).max(4096) }),
  recuperar: z.object({ email }),
  redefinir: z.object({ email, codigo, senha: senhaNova, codigoFator }),
  trocarSenha: z.object({ senhaAtual: senhaInformada, senhaNova, codigoFator }),
  trocarEmail: z.object({ novoEmail: email, senha: senhaInformada, codigoFator }),
  confirmarEmail: z.object({ novoEmail: email, codigoAtual: codigo, codigoNovo: codigo }),
  perfil: z.object({ nome }),
  preferencias: z.object({
    objetivos: z
      .array(z.enum(OBJETIVOS, OPCAO_INVALIDA), OPCAO_INVALIDA)
      .max(OBJETIVOS.length, OPCAO_INVALIDA)
      .transform((l) => [...new Set(l)])
      .optional(),
    lugar: z.enum(LUGARES, OPCAO_INVALIDA).nullable().optional(),
    tempo: z.literal(TEMPOS, OPCAO_INVALIDA).nullable().optional(),
    historico: z.boolean(OPCAO_INVALIDA).optional(),
    meta: z.int(OPCAO_INVALIDA).min(1, OPCAO_INVALIDA).max(7, OPCAO_INVALIDA).nullable().optional(),
    idioma,
    perguntas: z.literal(true, OPCAO_INVALIDA).optional(),
  }),
  aceite: z.object({ aceite: z.literal(true, { error: 'Para continuar, aceite os Termos e a Política de Privacidade.' }) }),
  /** Ação que pede a senha de novo: excluir a conta, ligar ou desligar as duas etapas. */
  comSenha: z.object({ senha: senhaInformada, codigoFator }),
  iniciarDuasEtapas: z.object({ senha: senhaInformada, codigoEmail: codigo }),
  confirmarDuasEtapas: z.object({ codigo: codigoDoFator, fatorId: z.uuid({ error: 'Autenticador inválido.' }).optional() }),
};

/** Valida uma entrada; a falha traz a primeira mensagem de cada campo. */
export function validar<T>(esquema: z.ZodType<T>, dados: unknown): ResultadoConta<T> {
  const r = esquema.safeParse(dados);
  if (r.success) return ok(r.data);
  const campos: Record<string, string> = {};
  for (const p of r.error.issues) {
    const campo = String(p.path[0] ?? '');
    if (campo && !campos[campo]) campos[campo] = p.message;
  }
  return falha({ codigo: 'dados_invalidos', campos });
}

// ---------------------------------------------------------------------------
// Erros do Auth
// ---------------------------------------------------------------------------
/** Erros do Auth que viram código para o app; o resto é genérico. */
export function traduzirErroAuth(e: ErroAuth): CodigoErro {
  switch (e.codigo) {
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'muitas_tentativas';
    case 'weak_password':
      return 'senha_fraca';
    case 'invalid_credentials':
      return 'credenciais';
    case 'email_not_confirmed':
      return 'email_nao_confirmado';
    case 'otp_expired':
      return 'codigo_invalido';
  }
  return e.status === 429 ? 'muitas_tentativas' : 'falha';
}

/**
 * O Auth não respondeu direito (rede, limite ou erro interno): não diz nada sobre a sessão.
 * Tratar isso como "deslogado" expulsaria todo mundo numa queda do Auth.
 */
export const authIndisponivel = (e: ErroAuth): boolean => !e.status || e.status === 429 || e.status >= 500;

/** Erros que só acontecem com e-mail já cadastrado: respondidos como sucesso, para não revelar a conta. */
const NAO_REVELAR = new Set(['user_already_exists', 'email_exists', 'over_email_send_rate_limit']);
export const deveOcultar = (e: ErroAuth): boolean => NAO_REVELAR.has(e.codigo ?? '');

/** Trocar a senha pela mesma não é erro (caso de quem chegou ao código pelo login). */
export const eraAMesmaSenha = (e: ErroAuth): boolean => e.codigo === 'same_password';

/**
 * Duas etapas nesta sessão. Só `confirmado` libera os poderes de admin: um token da segunda etapa
 * não basta se o autenticador já foi removido.
 */
export const situacaoDoFator = (u: Usuario): SituacaoFator => (!u.fatorId ? 'nenhum' : u.forte ? 'confirmado' : 'pendente');

// ---------------------------------------------------------------------------
// Cadastro
// ---------------------------------------------------------------------------
/** true se falta aceitar a versão vigente de algum documento. */
export const faltaAceite = (aceitos: Consentimento[]): boolean =>
  !DOCUMENTOS_VIGENTES.every((d) => aceitos.some((a) => a.documento === d.documento && a.versao === d.versao));

/** Metadados que o trigger `criar_perfil_no_cadastro` exige para criar o perfil e os consentimentos. */
export const metadadosDoCadastro = (nomeLimpo: string, idioma: Idioma = 'pt') => ({
  nome: nomeLimpo,
  idioma,
  maior_de_idade: true,
  termos_versao: VERSAO_TERMOS,
  privacidade_versao: VERSAO_PRIVACIDADE,
});

/**
 * Resposta do Have I Been Pwned (`SUFIXO:contagem` por linha) contém o sufixo?
 * Linhas com contagem 0 são enchimento (`Add-Padding`) e não contam.
 */
export function sufixoNaLista(resposta: string, sufixo: string): boolean {
  const alvo = sufixo.toUpperCase();
  return resposta.split('\n').some((linha) => {
    const [s, n] = linha.trim().split(':');
    return s?.toUpperCase() === alvo && Number(n) > 0;
  });
}
