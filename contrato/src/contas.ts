// Contas, sessão e papéis.

export type RotaContas =
  | '/contas/cadastro'
  | '/contas/reenviar'
  | '/contas/verificar'
  | '/contas/entrar'
  | '/contas/sessao'
  | '/contas/sair'
  | '/contas/renovar'
  | '/contas/recuperar'
  | '/contas/redefinir'
  | '/contas/senha'
  | '/contas/email'
  | '/contas/email/confirmar'
  | '/contas/duas-etapas/codigo'
  | '/contas/duas-etapas/iniciar'
  | '/contas/duas-etapas/confirmar'
  | '/contas/duas-etapas/desativar'
  | '/contas/perfil'
  | '/contas/preferencias'
  | '/contas/aceite'
  | '/contas/dados'
  | '/contas/excluir';

export type PedidoCadastro = { nome: string; email: string; senha: string; maiorDeIdade: boolean; aceite: boolean; idioma?: Idioma };

export type PedidoReenviar = { email: string };

export type PedidoVerificar = { email: string; codigo: string; senha: string; nome?: string };

export type PedidoEntrar = { email: string; senha: string };

export type PedidoRenovar = { renovacao: string };

export type PedidoRecuperar = { email: string };

/** `codigoFator` (aqui e abaixo): o do aplicativo autenticador, para quem ativou as duas etapas. */
export type PedidoRedefinir = { email: string; codigo: string; senha: string; codigoFator?: string };

export type PedidoTrocarSenha = { senhaAtual: string; senhaNova: string; codigoFator?: string };

export type PedidoTrocarEmail = { novoEmail: string; senha: string; codigoFator?: string };

/** Os dois códigos: o que chegou no e-mail atual e o que chegou no novo. */
export type PedidoConfirmarEmail = { novoEmail: string; codigoAtual: string; codigoNovo: string };

export type PedidoPerfil = { nome: string };

export type Objetivo = 'costas' | 'quadril' | 'pernas' | 'pescoco-e-ombros' | 'depois-do-treino' | 'na-cadeira';
export type Idioma = 'pt' | 'en' | 'es';
export type Lugar = 'casa' | 'trabalho' | 'academia';

/** Tudo opcional: o que falta ainda não foi respondido. */
export type Preferencias = {
  /** Marca do formato, posta pelo banco. */
  versao?: number;
  objetivos?: Objetivo[];
  lugar?: Lugar | null;
  /** Minutos por prática. */
  tempo?: 5 | 10 | 20 | null;
  /** `false` para de guardar o histórico de práticas. Sem resposta, ele é guardado. */
  historico?: boolean;
  /** Dias por semana que a pessoa quer praticar (1 a 7); null = sem meta. */
  meta?: number | null;
  /** Idioma das telas e dos e-mails. */
  idioma?: Idioma;
  /** Já viu (ou pulou) as perguntas do primeiro acesso. */
  perguntas?: true;
};

/** Só o que muda; o resto fica como está. */
export type PedidoPreferencias = Omit<Preferencias, 'versao'>;

export type PedidoAceite = { aceite: boolean };

export type PedidoComSenha = { senha: string; codigoFator?: string };

export type PedidoExcluir = PedidoComSenha;

/** Ativar as duas etapas: a senha e o código que `/contas/duas-etapas/codigo` mandou por e-mail. */
export type PedidoIniciarDuasEtapas = { senha: string; codigoEmail: string };

/** Só o nativo manda o corpo: com ele, a sessão cai mesmo com o token de acesso vencido. */
export type PedidoSair = { renovacao?: string };

/** `fatorId` só ao ativar; no login, a API já sabe qual é. */
export type PedidoConfirmarDuasEtapas = { codigo: string; fatorId?: string };

/** `uri`: otpauth://, para abrir o aplicativo no celular. `qr`: a mesma, em SVG. */
export type RespostaDuasEtapas = { fatorId: string; segredo: string; uri: string; qr: string };

/** `pendente`: a conta tem duas etapas e esta sessão ainda não informou o código. */
export type SituacaoDuasEtapas = 'nenhum' | 'pendente' | 'confirmado';

/** Papéis, do menor para o maior; cada um pode tudo o que os de baixo podem. Todo cadastro nasce aluno. */
export type Papel = 'aluno' | 'professor' | 'admin';

/** `papel` serve para o app decidir o que mostrar; quem decide o que é permitido é a API. */
export type Perfil = { nome: string; preferencias: Preferencias; papel: Papel };

/** Tokens do app nativo. `expiraEm`: validade do token de acesso, em segundos. */
export type Tokens = { acesso: string; renovacao: string; expiraEm: number };

export type RespostaSessao =
  | { logado: false }
  | {
      logado: true;
      email: string;
      perfil: Perfil | null;
      /** Os Termos ou a Política mudaram: o app pede o aceite antes de seguir. */
      aceitePendente: boolean;
      duasEtapas: SituacaoDuasEtapas;
      /** Só no nativo, quando a sessão é nova. */
      sessao?: Tokens;
    };

/** Tudo o que guardamos sobre a pessoa, em JSON legível (LGPD). Sem senha nem tokens. */
export type RespostaDados = { exportadoEm: string; dados: Record<string, unknown> };

export type RespostaRenovar = { sessao: Tokens };
