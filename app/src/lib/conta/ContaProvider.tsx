import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { chamarApi } from './api';
import { contaDisponivel } from './config';
import { codigoDoAuth } from './mensagens';
import { supabaseNativo } from './supabase';
import type { DadosCadastro, EstadoConta, Perfil, Resultado } from './tipos';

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

type RespostaSessao = { logado: boolean; email?: string; perfil?: Perfil | null };

const estadoDaResposta = (r: RespostaSessao): EstadoConta =>
  r.logado ? { status: 'logado', email: r.email ?? '', perfil: r.perfil ?? null } : { status: 'anonimo' };

const OK: Resultado = { ok: true };
const web = Platform.OS === 'web';

/**
 * Conta opcional. Mesma interface nas duas plataformas:
 * - web: tudo pelo BFF (cookie HttpOnly);
 * - Android: cadastro e reenvio pelo BFF (checagem de senha vazada), o resto
 *   direto no supabase-js, com a sessão no SecureStore.
 * O primeiro render é sempre 'carregando' (ou 'indisponivel'), igual ao HTML
 * estático, para não quebrar a hidratação.
 */
export function ContaProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoConta>(contaDisponivel ? { status: 'carregando' } : { status: 'indisponivel' });
  const [emailPendente, setEmailPendente] = useState<string | null>(null);
  const montado = useRef(true);

  const carregarPerfilNativo = useCallback(async (email: string) => {
    const sb = supabaseNativo();
    if (!sb) return;
    const { data } = await sb.from('perfis').select('nome, preferencias').maybeSingle();
    if (montado.current) setEstado({ status: 'logado', email, perfil: (data as Perfil | null) ?? null });
  }, []);

  useEffect(() => {
    montado.current = true;
    if (!contaDisponivel) return;

    if (web) {
      chamarApi<RespostaSessao>('/sessao').then((r) => {
        if (montado.current) setEstado(r.ok ? estadoDaResposta(r.dados) : { status: 'anonimo' });
      });
      return () => {
        montado.current = false;
      };
    }

    const sb = supabaseNativo();
    if (!sb) return;
    // Chamadas ao Supabase dentro do callback podem travar o cliente: ficam para depois do evento.
    const { data } = sb.auth.onAuthStateChange((_evento, sessao) => {
      setTimeout(() => {
        if (!montado.current) return;
        if (sessao?.user) carregarPerfilNativo(sessao.user.email ?? '');
        else setEstado({ status: 'anonimo' });
      }, 0);
    });
    return () => {
      montado.current = false;
      data.subscription.unsubscribe();
    };
  }, [carregarPerfilNativo]);

  const cadastrar = useCallback(async (d: DadosCadastro): Promise<Resultado> => {
    const r = await chamarApi<{ ok: true }>('/cadastro', d);
    if (!r.ok) return r;
    setEmailPendente(d.email.trim().toLowerCase());
    return OK;
  }, []);

  const reenviar = useCallback(async (): Promise<Resultado> => {
    if (!emailPendente) return { ok: false, erro: 'dados_invalidos' };
    const r = await chamarApi<{ ok: true }>('/reenviar', { email: emailPendente });
    return r.ok ? OK : r;
  }, [emailPendente]);

  const verificar = useCallback(
    async (codigo: string): Promise<Resultado> => {
      if (!emailPendente) return { ok: false, erro: 'dados_invalidos' };
      if (web) {
        const r = await chamarApi<RespostaSessao>('/verificar', { email: emailPendente, codigo });
        if (!r.ok) return r;
        setEstado(estadoDaResposta(r.dados));
      } else {
        const sb = supabaseNativo();
        if (!sb) return { ok: false, erro: 'sem_conexao' };
        const { error } = await sb.auth.verifyOtp({ email: emailPendente, token: codigo, type: 'email' });
        if (error) {
          const c = codigoDoAuth(error);
          return { ok: false, erro: c === 'falha' ? 'codigo_invalido' : c };
        }
      }
      setEmailPendente(null);
      return OK;
    },
    [emailPendente],
  );

  const entrar = useCallback(async (emailBruto: string, senha: string): Promise<Resultado> => {
    const email = emailBruto.trim().toLowerCase();
    let r: Resultado;
    if (web) {
      const resp = await chamarApi<RespostaSessao>('/entrar', { email, senha });
      if (resp.ok) setEstado(estadoDaResposta(resp.dados));
      r = resp.ok ? OK : resp;
    } else {
      const sb = supabaseNativo();
      if (!sb) return { ok: false, erro: 'sem_conexao' };
      const { error } = await sb.auth.signInWithPassword({ email, password: senha });
      r = error ? { ok: false, erro: codigoDoAuth(error) } : OK;
    }
    // Conta sem e-mail confirmado: manda um código novo e segue para a tela do código.
    if (!r.ok && r.erro === 'email_nao_confirmado') {
      setEmailPendente(email);
      await chamarApi('/reenviar', { email });
    }
    return r;
  }, []);

  const sair = useCallback(async (): Promise<Resultado> => {
    if (web) {
      // Os cookies são HttpOnly: só o servidor os apaga. Se /sair falhou, a sessão
      // continua no navegador, então a tela não pode dizer que saiu.
      const r = await chamarApi('/sair', {});
      if (!r.ok) return r;
    } else {
      // O supabase-js apaga a sessão local antes de chamar o servidor: sai mesmo offline.
      await supabaseNativo()?.auth.signOut({ scope: 'local' });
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
