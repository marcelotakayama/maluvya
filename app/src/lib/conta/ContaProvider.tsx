import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { chamarApi, type RespostaApi } from './api';
import { contaDisponivel } from './config';
import { apagarSessao, chamarAutenticado, gravarSessao, lerSessao } from './sessaoNativa';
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
};

const ContaContexto = createContext<Conta | null>(null);

export function useConta(): Conta {
  const c = useContext(ContaContexto);
  if (!c) throw new Error('useConta fora do ContaProvider');
  return c;
}

const estadoDaResposta = (r: RespostaSessao): EstadoConta =>
  r.logado ? { status: 'logado', email: r.email, perfil: r.perfil } : { status: 'anonimo' };

const OK: Resultado = { ok: true };

type Pendente = { email: string; senha: string; nome?: string };
const web = Platform.OS === 'web';

/**
 * Conta opcional. Toda regra mora na API (serviço em backend/); aqui só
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

  useEffect(() => {
    montado.current = true;
    if (!contaDisponivel) return;
    (async () => {
      if (web) {
        const r = await chamarApi<RespostaSessao>('/contas/sessao');
        if (montado.current) setEstado(r.ok ? estadoDaResposta(r.dados) : { status: 'anonimo' });
        return;
      }
      const guardada = await lerSessao();
      if (!guardada) {
        if (montado.current) setEstado({ status: 'anonimo' });
        return;
      }
      // Abre com o último perfil conhecido (funciona offline) e confirma com a API.
      if (montado.current) setEstado({ status: 'logado', email: guardada.email, perfil: guardada.perfil });
      const r = await chamarAutenticado<RespostaSessao>('/contas/sessao');
      if (!montado.current) return;
      if (r.ok && r.dados.logado) {
        const s = await lerSessao();
        if (s) await gravarSessao({ ...s, email: r.dados.email, perfil: r.dados.perfil });
        setEstado(estadoDaResposta(r.dados));
      } else if (!r.ok && r.erro === 'sem_conexao') {
        // Sem rede: continua com o perfil guardado.
      } else {
        await apagarSessao();
        setEstado({ status: 'anonimo' });
      }
    })();
    return () => {
      montado.current = false;
    };
  }, []);

  /** Depois de /entrar ou /verificar: no nativo guarda os tokens; nas duas, atualiza a tela. */
  const aplicarLogin = useCallback(async (r: RespostaApi<RespostaSessao>): Promise<Resultado> => {
    if (!r.ok) return r;
    if (!web && r.dados.logado && r.dados.sessao) {
      await gravarSessao({ ...r.dados.sessao, email: r.dados.email, perfil: r.dados.perfil });
    }
    setEstado(estadoDaResposta(r.dados));
    return OK;
  }, []);

  const cadastrar = useCallback(async (d: DadosCadastro): Promise<Resultado> => {
    const r = await chamarApi<{ ok: true }>('/contas/cadastro', d);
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
    } else {
      // Apaga a sessão local primeiro: sai mesmo offline. A revogação no servidor é melhor esforço.
      const s = await lerSessao();
      await apagarSessao();
      if (s) await chamarApi('/contas/sair', {}, s.acesso);
    }
    setEstado({ status: 'anonimo' });
    return OK;
  }, []);

  const valor = useMemo(
    () => ({ estado, emailPendente, cadastrar, verificar, reenviar, entrar, sair }),
    [estado, emailPendente, cadastrar, verificar, reenviar, entrar, sair],
  );

  return <ContaContexto.Provider value={valor}>{children}</ContaContexto.Provider>;
}
