import type {
  PedidoComSenha,
  PedidoConfirmarDuasEtapas,
  PedidoConfirmarEmail,
  PedidoExcluir,
  PedidoIniciarDuasEtapas,
  PedidoPreferencias,
  PedidoRedefinir,
  PedidoSair,
  PedidoTrocarEmail,
  PedidoTrocarSenha,
  RespostaDados,
  RespostaDuasEtapas,
  RespostaOk,
} from '@maluvya/contrato';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { idiomaAtual, usarIdiomaDaConta } from '@/lib/idioma';
import { chamarApi, type RespostaApi } from './api';
import { contaDisponivel } from './config';
import { apagarSessao, chamarComSessao, gravarSessao, lerSessao, vezDaSessao } from './sessaoNativa';
import type { DadosCadastro, EstadoConta, RespostaSessao, Resultado } from './tipos';

type Conta = {
  estado: EstadoConta;
  /** E-mail que espera o código (fica só na memória, nunca na URL). */
  emailPendente: string | null;
  cadastrar: (d: DadosCadastro) => Promise<Resultado>;
  verificar: (codigo: string) => Promise<Resultado>;
  reenviar: () => Promise<Resultado>;
  entrar: (email: string, senha: string) => Promise<Resultado>;
  /** Na web só sai de verdade se o servidor apagou os cookies; senão devolve o erro. */
  sair: () => Promise<Resultado>;
  /** Pergunta de novo à API se há sessão (depois de uma falha de conexão). */
  conferirSessao: () => Promise<void>;
  recuperar: (email: string) => Promise<Resultado>;
  redefinir: (p: PedidoRedefinir) => Promise<Resultado>;
  trocarSenha: (p: PedidoTrocarSenha) => Promise<Resultado>;
  trocarEmail: (p: PedidoTrocarEmail) => Promise<Resultado>;
  confirmarEmail: (p: PedidoConfirmarEmail) => Promise<Resultado>;
  mudarNome: (nome: string) => Promise<Resultado>;
  mudarPreferencias: (p: PedidoPreferencias) => Promise<Resultado>;
  aceitarDocumentos: (aceite: boolean) => Promise<Resultado>;
  exportarDados: () => Promise<RespostaApi<RespostaDados>>;
  excluirConta: (p: PedidoExcluir) => Promise<Resultado>;
  /** Pede o código por e-mail que `iniciarDuasEtapas` exige. */
  pedirCodigoDuasEtapas: (p: PedidoComSenha) => Promise<Resultado>;
  iniciarDuasEtapas: (p: PedidoIniciarDuasEtapas) => Promise<RespostaApi<RespostaDuasEtapas>>;
  /** Ativa as duas etapas ou, já ativas, conclui a segunda etapa desta sessão. */
  confirmarDuasEtapas: (p: PedidoConfirmarDuasEtapas) => Promise<Resultado>;
  desativarDuasEtapas: (p: PedidoComSenha) => Promise<Resultado>;
  /** Chamada à API em nome de quem está logado (sequências). Sessão encerrada volta para o login. */
  chamar: <T>(rota: string, corpo?: unknown) => Promise<RespostaApi<T>>;
};

const web = Platform.OS === 'web';

const ContaContexto = createContext<Conta | null>(null);

export function useConta(): Conta {
  const c = useContext(ContaContexto);
  if (!c) throw new Error('useConta fora do ContaProvider');
  return c;
}

const estadoDaResposta = (r: RespostaSessao): EstadoConta =>
  r.logado
    ? { status: 'logado', email: r.email, perfil: r.perfil, aceitePendente: r.aceitePendente, duasEtapas: r.duasEtapas }
    : { status: 'anonimo' };

const OK: Resultado = { ok: true };

/** Nativo: guarda os tokens novos, se vieram, e os dados que o app mostra offline. */
async function guardarDados(d: Extract<RespostaSessao, { logado: true }>): Promise<void> {
  if (web) return;
  const vez = vezDaSessao();
  const { email, perfil, aceitePendente, duasEtapas } = d;
  const tokens = d.sessao ?? (await lerSessao());
  if (tokens)
    await gravarSessao(
      {
        acesso: tokens.acesso,
        renovacao: tokens.renovacao,
        expiraEm: tokens.expiraEm,
        email,
        perfil,
        aceitePendente,
        duasEtapas,
      },
      vez,
    );
}

type Pendente = { email: string; senha: string; nome?: string };

/**
 * Conta, obrigatória para usar o app. Toda regra mora na API (serviço em backend/); aqui só
 * há estado de tela e transporte:
 * - web: cookie HttpOnly, o JS nunca vê token;
 * - nativo: os tokens vêm no corpo e ficam no SecureStore (sessaoNativa.ts).
 * O primeiro render é sempre 'carregando' (ou 'indisponivel'), igual ao HTML
 * estático, para não quebrar a hidratação.
 */
export function ContaProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoConta>(contaDisponivel ? { status: 'carregando' } : { status: 'indisponivel' });
  // Cadastro esperando o código, só na memória. A senha (e o nome) vão junto na confirmação:
  // quem digita o código define a senha da conta, e não quem cadastrou o e-mail antes.
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const emailPendente = pendente?.email ?? null;
  const montado = useRef(true);
  const mudar = useCallback((e: EstadoConta) => {
    if (montado.current) setEstado(e);
  }, []);

  /** Só a API dizendo que a sessão não vale apaga a sessão; qualquer outra falha a mantém. */
  const conferirSessao = useCallback(async () => {
    const vez = vezDaSessao();
    const guardada = web ? null : await lerSessao();
    if (!web && !guardada) return mudar({ status: 'anonimo' });
    // Nativo: abre com o último perfil conhecido (funciona offline) e confirma com a API.
    if (guardada) {
      const { email, perfil, aceitePendente = false, duasEtapas = 'nenhum' } = guardada;
      mudar({ status: 'logado', email, perfil, aceitePendente, duasEtapas });
    }
    const r = await chamarComSessao<RespostaSessao>('/contas/sessao');
    // A pessoa saiu enquanto a resposta vinha: a tela já está certa.
    if (vez !== vezDaSessao()) return;
    if (r.ok) {
      if (r.dados.logado) {
        await guardarDados(r.dados);
        if (vez !== vezDaSessao()) return;
      } else if (!web) await apagarSessao();
      return mudar(estadoDaResposta(r.dados));
    }
    if (r.erro === 'nao_autenticado') {
      if (!web) await apagarSessao();
      return mudar({ status: 'anonimo' });
    }
    if (!guardada) mudar({ status: 'sem_servidor' });
  }, [mudar]);

  useEffect(() => {
    montado.current = true;
    if (contaDisponivel) void conferirSessao();
    return () => {
      montado.current = false;
    };
  }, [conferirSessao]);

  /** Resposta com os dados da conta: no nativo guarda tokens e dados; nas duas, atualiza a tela. */
  const aplicarLogin = useCallback(async (r: RespostaApi<RespostaSessao>): Promise<Resultado> => {
    if (!r.ok) return r;
    const vez = vezDaSessao();
    if (r.dados.logado) await guardarDados(r.dados);
    if (vez !== vezDaSessao()) return { ok: false, erro: 'sem_conexao' };
    setEstado(estadoDaResposta(r.dados));
    return OK;
  }, []);

  const cadastrar = useCallback(async (d: DadosCadastro): Promise<Resultado> => {
    const r = await chamarApi<{ ok: true }>('/contas/cadastro', { ...d, idioma: idiomaAtual() } satisfies DadosCadastro);
    if (!r.ok) return r;
    setPendente({ email: d.email.trim().toLowerCase(), senha: d.senha, nome: d.nome.trim() });
    return OK;
  }, []);

  const reenviar = useCallback(async (): Promise<Resultado> => {
    if (!emailPendente) return { ok: false, erro: 'dados_invalidos' };
    const r = await chamarApi<{ ok: true }>('/contas/reenviar', { email: emailPendente });
    return r.ok ? OK : r;
  }, [emailPendente]);

  const verificar = useCallback(
    async (codigo: string): Promise<Resultado> => {
      if (!pendente) return { ok: false, erro: 'dados_invalidos' };
      const { email, senha, nome } = pendente;
      const r = await aplicarLogin(await chamarApi<RespostaSessao>('/contas/verificar', { email, codigo, senha, nome }));
      if (r.ok) setPendente(null);
      return r;
    },
    [pendente, aplicarLogin],
  );

  const entrar = useCallback(
    async (emailBruto: string, senha: string): Promise<Resultado> => {
      const r = await aplicarLogin(await chamarApi<RespostaSessao>('/contas/entrar', { email: emailBruto, senha }));
      // Conta sem e-mail confirmado: manda um código novo e segue para a tela do código.
      if (!r.ok && r.erro === 'email_nao_confirmado') {
        const email = emailBruto.trim().toLowerCase();
        setPendente({ email, senha });
        await chamarApi('/contas/reenviar', { email });
      }
      return r;
    },
    [aplicarLogin],
  );

  const sair = useCallback(async (): Promise<Resultado> => {
    if (web) {
      // Os cookies são HttpOnly: só o servidor os apaga. Se /sair falhou, a sessão
      // continua no navegador, então a tela não pode dizer que saiu.
      const r = await chamarApi('/contas/sair', {});
      if (!r.ok) return r;
      await apagarSessao();
      setEstado({ status: 'anonimo', saiu: true });
      return OK;
    }
    // Apaga a sessão local e troca a tela primeiro: sai mesmo offline. A revogação no servidor é melhor
    // esforço, e leva o token de renovação porque o de acesso pode ter vencido.
    const s = await lerSessao();
    await apagarSessao();
    setEstado({ status: 'anonimo', saiu: true });
    if (s) await chamarApi('/contas/sair', { renovacao: s.renovacao } satisfies PedidoSair, s.acesso);
    return OK;
  }, []);

  /** Chamada de quem está logado; se a sessão acabou no meio, volta para o login. */
  const comSessao = useCallback(async <T,>(rota: string, corpo?: unknown): Promise<RespostaApi<T>> => {
    const r = await chamarComSessao<T>(rota, corpo);
    if (!r.ok && r.erro === 'nao_autenticado') {
      if (!web) await apagarSessao();
      setEstado({ status: 'anonimo' });
    }
    return r;
  }, []);

  const acoes = useMemo(
    () => ({
      recuperar: async (email: string): Promise<Resultado> => {
        const r = await chamarApi<RespostaOk>('/contas/recuperar', { email });
        return r.ok ? OK : r;
      },
      redefinir: async (p: PedidoRedefinir) => aplicarLogin(await chamarApi<RespostaSessao>('/contas/redefinir', p)),
      trocarSenha: async (p: PedidoTrocarSenha) => aplicarLogin(await comSessao<RespostaSessao>('/contas/senha', p)),
      trocarEmail: async (p: PedidoTrocarEmail): Promise<Resultado> => {
        const r = await comSessao<RespostaOk>('/contas/email', p);
        return r.ok ? OK : r;
      },
      confirmarEmail: async (p: PedidoConfirmarEmail) => aplicarLogin(await comSessao<RespostaSessao>('/contas/email/confirmar', p)),
      mudarNome: async (nome: string) => aplicarLogin(await comSessao<RespostaSessao>('/contas/perfil', { nome })),
      mudarPreferencias: async (p: PedidoPreferencias) => aplicarLogin(await comSessao<RespostaSessao>('/contas/preferencias', p)),
      aceitarDocumentos: async (aceite: boolean) => aplicarLogin(await comSessao<RespostaSessao>('/contas/aceite', { aceite })),
      pedirCodigoDuasEtapas: async (p: PedidoComSenha): Promise<Resultado> => {
        const r = await comSessao<RespostaOk>('/contas/duas-etapas/codigo', p);
        return r.ok ? OK : r;
      },
      iniciarDuasEtapas: (p: PedidoIniciarDuasEtapas) => comSessao<RespostaDuasEtapas>('/contas/duas-etapas/iniciar', p),
      confirmarDuasEtapas: async (p: PedidoConfirmarDuasEtapas) =>
        aplicarLogin(await comSessao<RespostaSessao>('/contas/duas-etapas/confirmar', p)),
      desativarDuasEtapas: async (p: PedidoComSenha): Promise<Resultado> => {
        const r = await comSessao<RespostaOk>('/contas/duas-etapas/desativar', p);
        if (!r.ok) return r;
        await conferirSessao();
        return OK;
      },
      exportarDados: () => comSessao<RespostaDados>('/contas/dados'),
      excluirConta: async (p: PedidoExcluir): Promise<Resultado> => {
        const r = await comSessao<RespostaOk>('/contas/excluir', p);
        if (!r.ok) return r;
        if (!web) await apagarSessao();
        setEstado({ status: 'anonimo', saiu: true });
        return OK;
      },
    }),
    [aplicarLogin, comSessao, conferirSessao],
  );

  // A conta leva o idioma para os outros aparelhos e para os e-mails. Conta que ainda não tem um recebe o da tela.
  const logado = estado.status === 'logado' && !estado.aceitePendente;
  const daConta = estado.status === 'logado' ? estado.perfil?.preferencias.idioma : undefined;
  const { mudarPreferencias } = acoes;
  useEffect(() => {
    usarIdiomaDaConta(daConta ?? null);
    if (logado && !daConta && idiomaAtual() !== 'pt') void mudarPreferencias({ idioma: idiomaAtual() });
  }, [logado, daConta, mudarPreferencias]);

  const valor = useMemo(
    () => ({ estado, emailPendente, cadastrar, verificar, reenviar, entrar, sair, conferirSessao, chamar: comSessao, ...acoes }),
    [estado, emailPendente, cadastrar, verificar, reenviar, entrar, sair, conferirSessao, comSessao, acoes],
  );

  return <ContaContexto.Provider value={valor}>{children}</ContaContexto.Provider>;
}
