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
 *   POST /contas/preferencias     PedidoPreferencias   -> RespostaSessao (só o que muda)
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
 *   POST /sequencias/link     PedidoLink        -> RespostaLink       (ligar: só professor e admin)
 *   GET  /sequencias/compartilhada?codigo=      -> RespostaCompartilhada (a de outra pessoa, pelo link)
 *
 * Histórico de quem está logado (não grava com a preferência `historico: false`):
 *   GET  /praticas                              -> RespostaPraticas
 *   POST /praticas/registrar  Pratica           -> RespostaPratica
 *   POST /praticas/avaliar    PedidoAvaliar     -> RespostaOk         ("esta prática ajudou?")
 *   POST /praticas/excluir    PedidoId          -> RespostaOk
 *   POST /praticas/limpar     {}                -> RespostaOk         (apaga todas)
 *
 * Perfil público (cada um cria o seu, se quiser):
 *   GET  /perfis?id=                            -> RespostaPerfilPublico
 *   GET  /perfis/meu                            -> RespostaMeuPerfil
 *   POST /perfis/salvar       PedidoPerfilPublico -> RespostaMeuPerfil
 *
 * Favoritos de quem está logado (posturas e sequências prontas):
 *   GET  /favoritos                             -> RespostaFavoritos
 *   POST /favoritos/salvar    PedidoFavorito    -> RespostaOk         (marca ou desmarca)
 *
 * Anotações nas posturas, de quem está logado:
 *   GET  /anotacoes                             -> RespostaAnotacoes
 *   POST /anotacoes/salvar    Anotacao          -> RespostaOk         (texto vazio apaga)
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
 *   GET  /admin/avaliacoes                       -> RespostaAvaliacoes (só somas)
 *   GET  /admin/usuarios?busca=&pagina=          -> RespostaUsuarios
 *   POST /admin/usuarios/papel  PedidoTrocarPapel -> RespostaPapelTrocado
 *   POST /admin/perfis/ocultar  PedidoOcultarPerfil -> RespostaOk
 *
 * Web (pedido com Origin permitida): sessão em cookie HttpOnly, nunca token no corpo.
 * Nativo (sem Origin): tokens em `sessao` no corpo; de volta em `Authorization: Bearer`.
 * Erro: status HTTP + ErroApi.
 */

export type * from './comum.ts';
export type * from './contas.ts';
export type * from './admin.ts';
export type * from './sequencias.ts';
export type * from './favoritos.ts';
export type * from './anotacoes.ts';
export type * from './publicacoes.ts';
export type * from './suporte.ts';
export type * from './praticas.ts';
export type * from './perfis.ts';
