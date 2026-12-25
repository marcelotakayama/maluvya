import type {
  PedidoLink,
  PedidoSequencia,
  RespostaLink,
  RespostaOk,
  RespostaSequencia,
  RespostaSequencias,
  Sequencia,
} from '@maluvya/contrato';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useConta } from '@/lib/conta/ContaProvider';
import type { Resultado } from '@/lib/conta/tipos';
import { apagarLembrete } from '@/lib/lembretes';
import { gravarCopia, lerCopia } from '@/lib/copiaLocal';

type Estado = { status: 'carregando' } | { status: 'erro' } | { status: 'pronto'; lista: Sequencia[] };

type Sequencias = {
  estado: Estado;
  recarregar: () => Promise<void>;
  salvar: (p: PedidoSequencia) => Promise<Resultado>;
  excluir: (id: string) => Promise<Resultado>;
  /** Liga ou desliga o link de quem ensina. */
  mudarLink: (id: string, ativo: boolean) => Promise<Resultado>;
};

const Contexto = createContext<Sequencias | null>(null);

export function useSequencias(): Sequencias {
  const c = useContext(Contexto);
  if (!c) throw new Error('useSequencias fora do SequenciasProvider');
  return c;
}

/** Uma sequência pelo id: ela, null (não existe) ou undefined (ainda não dá para saber). */
export function useSequencia(id: string | undefined): Sequencia | null | undefined {
  const { estado } = useSequencias();
  return estado.status === 'pronto' ? (estado.lista.find((s) => s.id === id) ?? null) : undefined;
}

/**
 * Sequências de quem está logado. A API é a dona; no celular, uma cópia no aparelho abre a lista
 * na hora e deixa praticar sem internet. Criar, alterar e excluir precisam da API.
 */
export function SequenciasProvider({ email, children }: { email: string | null; children: ReactNode }) {
  const { chamar } = useConta();
  const [estado, setEstado] = useState<Estado>({ status: 'carregando' });
  /** Muda a cada gravação: uma lista pedida antes dela chega velha e é ignorada. */
  const versao = useRef(0);

  const guardar = useCallback((mudar: (lista: Sequencia[]) => Sequencia[]) => {
    versao.current += 1;
    setEstado((e) => ({ status: 'pronto', lista: mudar(e.status === 'pronto' ? e.lista : []) }));
  }, []);

  const recarregar = useCallback(async () => {
    const pedida = versao.current;
    const r = await chamar<RespostaSequencias>('/sequencias');
    if (pedida !== versao.current) return;
    if (r.ok) setEstado({ status: 'pronto', lista: r.dados.sequencias });
    else setEstado((e) => (e.status === 'pronto' ? e : { status: 'erro' }));
  }, [chamar]);

  useEffect(() => {
    if (!email) return;
    let vivo = true;
    void (async () => {
      const copia = await lerCopia('sequencias', email);
      if (!vivo) return;
      if (copia) setEstado({ status: 'pronto', lista: copia });
      await recarregar();
    })();
    return () => {
      vivo = false;
    };
  }, [email, recarregar]);

  useEffect(() => {
    if (email && estado.status === 'pronto') void gravarCopia('sequencias', email, estado.lista);
  }, [email, estado]);

  const salvar = useCallback(
    async (p: PedidoSequencia): Promise<Resultado> => {
      const r = await chamar<RespostaSequencia>('/sequencias/salvar', p);
      if (!r.ok) return r;
      const { sequencia } = r.dados;
      guardar((lista) => [sequencia, ...lista.filter((s) => s.id !== sequencia.id)]);
      return { ok: true };
    },
    [chamar, guardar],
  );

  const excluir = useCallback(
    async (id: string): Promise<Resultado> => {
      const r = await chamar<RespostaOk>('/sequencias/excluir', { id });
      if (!r.ok) return r;
      void apagarLembrete({ tipo: 'sequencia', id });
      guardar((lista) => lista.filter((s) => s.id !== id));
      return { ok: true };
    },
    [chamar, guardar],
  );

  const mudarLink = useCallback(
    async (id: string, ativo: boolean): Promise<Resultado> => {
      const r = await chamar<RespostaLink>('/sequencias/link', { id, ativo } satisfies PedidoLink);
      if (!r.ok) return r;
      guardar((lista) => lista.map((s) => (s.id === id ? { ...s, link: r.dados.link } : s)));
      return { ok: true };
    },
    [chamar, guardar],
  );

  const valor = useMemo(() => ({ estado, recarregar, salvar, excluir, mudarLink }), [estado, recarregar, salvar, excluir, mudarLink]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
