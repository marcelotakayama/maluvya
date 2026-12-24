/**
 * Contrato da API do Maluvya. O backend implementa, o app consome; mudar um formato
 * aqui quebra o typecheck dos dois lados. Só tipos: importe sempre com `import type`.
 *
 * Rotas (todas sob a URL da API):
 *   POST /contas/cadastro   PedidoCadastro  -> RespostaOk
 *   POST /contas/reenviar   PedidoReenviar  -> RespostaOk
 *   POST /contas/verificar  PedidoVerificar -> RespostaSessao (logado)
 *   POST /contas/entrar     PedidoEntrar    -> RespostaSessao (logado)
 *   GET  /contas/sessao                     -> RespostaSessao
 *   POST /contas/sair                       -> RespostaOk
 *   POST /contas/renovar    PedidoRenovar   -> RespostaRenovar   (só nativo)
 *   POST /contas/recuperar  PedidoRecuperar -> RespostaOk        (manda o código por e-mail)
 *   POST /contas/redefinir  PedidoRedefinir -> RespostaSessao    (logado, com a senha nova)
 *
 * Com sessão (cookie ou Bearer):
 *   POST /contas/senha            PedidoTrocarSenha    -> RespostaSessao (sessão nova; as outras caem)
 *   POST /contas/email            PedidoTrocarEmail    -> RespostaOk     (manda um código para cada endereço)
 *   POST /contas/email/confirmar  PedidoConfirmarEmail -> RespostaSessao (sessão nova; as outras caem)
 *   POST /contas/perfil           PedidoPerfil         -> RespostaSessao
 *   POST /contas/aceite           PedidoAceite         -> RespostaSessao (versão vigente dos documentos)
 *   GET  /contas/dados                                 -> RespostaDados  (cópia de tudo o que guardamos)
 *   POST /contas/excluir          PedidoExcluir        -> RespostaOk     (apaga a conta, sem volta)
 *   POST /contas/duas-etapas/iniciar   PedidoComSenha           -> RespostaDuasEtapas (segredo para o aplicativo)
 *   POST /contas/duas-etapas/confirmar PedidoConfirmarDuasEtapas -> RespostaSessao    (ativa, ou conclui o login)
 *   POST /contas/duas-etapas/desativar PedidoComSenha           -> RespostaOk
 *
 * Sequências de quem está logado:
 *   GET  /sequencias                            -> RespostaSequencias
 *   POST /sequencias/salvar   PedidoSequencia   -> RespostaSequencia  (cria ou altera, conforme o id)
 *   POST /sequencias/excluir  PedidoExcluirSequencia -> RespostaOk
 *
 * Sequências prontas (leitura: todos; envio: professor e admin):
 *   GET  /publicacoes                             -> RespostaProntas       (as que estão no ar)
 *   GET  /publicacoes/minhas                      -> RespostaPublicacoes   (as próprias; admin: também as oficiais)
 *   POST /publicacoes/enviar   PedidoPublicar     -> RespostaPublicacao    (admin publica na hora; professor vai para análise)
 *   POST /publicacoes/excluir  PedidoId           -> RespostaOk
 *   GET  /admin/publicacoes?status=               -> RespostaPublicacoes
 *   POST /admin/publicacoes/decidir PedidoDecidir -> RespostaPublicacao
 *   POST /admin/publicacoes/retirar PedidoRetirar -> RespostaPublicacao    (tira do ar, com o motivo)
 *
 * Central de atendimento (quem está logado, nos próprios chamados):
 *   GET  /suporte/chamados                        -> RespostaChamados
 *   GET  /suporte/chamado?id=                     -> RespostaChamado       (marca como visto)
 *   POST /suporte/anexos       PedidoAnexo        -> RespostaAnexo         (link para enviar o arquivo por PUT)
 *   POST /suporte/abrir        PedidoAbrirChamado -> RespostaChamado
 *   POST /suporte/responder    PedidoResponderChamado -> RespostaChamado
 *   POST /suporte/resolver     PedidoId           -> RespostaChamado
 * Atendimento (só admin):
 *   GET  /admin/pendencias                        -> RespostaPendencias
 *   GET  /admin/chamados?<FiltrosChamados>&pagina= -> RespostaAtendimento  (listas separadas por vírgula)
 *   GET  /admin/chamado?id=                       -> RespostaChamadoAdmin
 *   POST /admin/chamados/responder PedidoAtender  -> RespostaChamadoAdmin  (resposta ou nota interna)
 *   POST /admin/chamados/alterar   PedidoAlterarChamado -> RespostaChamadoAdmin
 *   POST /admin/chamados/bloquear  PedidoBloquear -> RespostaOk
 *   GET  /admin/filtros                           -> RespostaFiltros
 *   POST /admin/filtros/salvar     FiltroSalvo    -> RespostaOk
 *   POST /admin/filtros/excluir    PedidoId       -> RespostaOk
 *
 *   GET  /saude                                        -> RespostaSaude  (para a hospedagem)
 *
 * Administração (só admin; sessão como nas outras rotas; exige as duas etapas):
 *   GET  /admin/resumo                           -> RespostaResumo
 *   GET  /admin/usuarios?busca=&pagina=          -> RespostaUsuarios
 *   POST /admin/usuarios/papel  PedidoTrocarPapel -> RespostaPapelTrocado
 *
 * Web (pedido com Origin permitida): sessão em cookie HttpOnly, nunca token no corpo.
 * Nativo (sem Origin): tokens em `sessao` no corpo; de volta em `Authorization: Bearer`.
 * Erro: status HTTP + ErroApi.
 */

export type RotaAdmin = '/admin/resumo' | '/admin/usuarios' | '/admin/usuarios/papel' | '/admin/pendencias'
  | '/admin/publicacoes' | '/admin/publicacoes/decidir' | '/admin/publicacoes/retirar'
  | '/admin/chamados' | '/admin/chamado' | '/admin/chamados/responder' | '/admin/chamados/alterar' | '/admin/chamados/bloquear'
  | '/admin/filtros' | '/admin/filtros/salvar' | '/admin/filtros/excluir';

export type RotaPublicacoes = '/publicacoes' | '/publicacoes/minhas' | '/publicacoes/enviar' | '/publicacoes/excluir';

export type RotaSuporte = '/suporte/chamados' | '/suporte/chamado' | '/suporte/anexos' | '/suporte/abrir' | '/suporte/responder' | '/suporte/resolver';

export type RotaContas = '/contas/cadastro' | '/contas/reenviar' | '/contas/verificar' | '/contas/entrar' | '/contas/sessao' | '/contas/sair' | '/contas/renovar'
  | '/contas/recuperar' | '/contas/redefinir' | '/contas/senha' | '/contas/email' | '/contas/email/confirmar'
  | '/contas/duas-etapas/iniciar' | '/contas/duas-etapas/confirmar' | '/contas/duas-etapas/desativar'
  | '/contas/perfil' | '/contas/aceite' | '/contas/dados' | '/contas/excluir';

export type RotaSequencias = '/sequencias' | '/sequencias/salvar' | '/sequencias/excluir';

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
  /** Em `dados_invalidos`: a mensagem (pt-BR) de cada campo, pronta para a tela. */
  campos?: Record<string, string>;
};

export type PedidoCadastro = { nome: string; email: string; senha: string; maiorDeIdade: boolean; aceite: boolean };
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
export type PedidoAceite = { aceite: boolean };
export type PedidoComSenha = { senha: string; codigoFator?: string };
export type PedidoExcluir = PedidoComSenha;
/** `fatorId` só ao ativar; no login, a API já sabe qual é. */
export type PedidoConfirmarDuasEtapas = { codigo: string; fatorId?: string };
/** `uri`: otpauth://, para abrir o aplicativo no celular. `qr`: a mesma, em SVG. */
export type RespostaDuasEtapas = { fatorId: string; segredo: string; uri: string; qr: string };

/** `pendente`: a conta tem duas etapas e esta sessão ainda não informou o código. */
export type SituacaoDuasEtapas = 'nenhum' | 'pendente' | 'confirmado';

/** Papéis, do menor para o maior; cada um pode tudo o que os de baixo podem. Todo cadastro nasce aluno. */
export type Papel = 'aluno' | 'professor' | 'admin';

/** `papel` serve para o app decidir o que mostrar; quem decide o que é permitido é a API. */
export type Perfil = { nome: string; preferencias: Record<string, unknown>; papel: Papel };

/** Tokens do app nativo. `expiraEm`: validade do token de acesso, em segundos. */
export type Tokens = { acesso: string; renovacao: string; expiraEm: number };

export type RespostaOk = { ok: true };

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

/** Uma postura na sequência. `duracao` em segundos; null = sem tempo (a pessoa avança sozinha). */
export type ItemSequencia = { pose: string; duracao: number | null };

/** `id`: UUID criado pelo app. `descanso`: segundos entre as posturas; null = sem descanso. */
export type PedidoSequencia = { id: string; nome: string; itens: ItemSequencia[]; descanso: number | null };
export type Sequencia = PedidoSequencia & { atualizadaEm: string };
export type PedidoExcluirSequencia = { id: string };
export type RespostaSequencia = { sequencia: Sequencia };
export type RespostaSequencias = { sequencias: Sequencia[] };

export type RespostaSaude = { ok: boolean };

export type RespostaRenovar = { sessao: Tokens };

/** `confirmado`: a conta já confirmou o e-mail (sem isso, ainda não entra). */
export type UsuarioAdmin = { id: string; email: string; nome: string; papel: Papel; criadoEm: string; confirmado: boolean };

/** Contas confirmadas (total, por papel e novas nos últimos 7 dias) e as que esperam o código. */
export type RespostaResumo = { total: number; aluno: number; professor: number; admin: number; novos7Dias: number; pendentes: number };

/** Página de usuários (20 por página). `temMais`: há próxima página. */
export type RespostaUsuarios = { usuarios: UsuarioAdmin[]; pagina: number; temMais: boolean };

export type PedidoTrocarPapel = { usuarioId: string; papel: Papel };

/** Trocar o papel encerra as sessões da pessoa: ela entra de novo já com o papel novo. */
export type RespostaPapelTrocado = { usuarioId: string; papel: Papel; anterior: Papel };

export type PedidoId = { id: string };

// ---------------------------------------------------------------------------
// Sequências prontas
// ---------------------------------------------------------------------------

/** Uma sequência pronta, no ar. `autor`: nome do professor; null = Maluvya. */
export type Pronta = { id: string; nome: string; descricao: string; itens: ItemSequencia[]; descanso: number | null; autor: string | null; publicadaEm: string };
export type RespostaProntas = { prontas: Pronta[] };

export type StatusPublicacao = 'em_analise' | 'publicada' | 'rejeitada' | 'retirada';

/** Uma publicação como o autor e os admins veem: a última versão enviada e a situação dela. */
export type Publicacao = {
  id: string;
  nome: string;
  descricao: string;
  itens: ItemSequencia[];
  descanso: number | null;
  autor: string | null;
  status: StatusPublicacao;
  versao: number;
  /** O que o admin escreveu ao rejeitar ou retirar. */
  mensagem: string | null;
  /** Há uma versão aprovada no ar (pode ser anterior a esta). */
  noAr: boolean;
  enviadaEm: string;
};
export type PedidoPublicar = { id: string; nome: string; descricao: string; itens: ItemSequencia[]; descanso: number | null };
export type PedidoDecidir = { id: string; versao: number; aprovar: boolean; mensagem?: string };
export type PedidoRetirar = { id: string; mensagem: string };
export type RespostaPublicacao = { publicacao: Publicacao };
export type RespostaPublicacoes = { publicacoes: Publicacao[] };

// ---------------------------------------------------------------------------
// Central de atendimento
// ---------------------------------------------------------------------------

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
export type PedidoAbrirChamado = { id: string; categoria: CategoriaChamado; assunto: string; descricao: string; anexos: string[]; contexto: string };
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

/** O que espera um admin. */
export type RespostaPendencias = { chamados: number; suspeitos: number; publicacoes: number };
