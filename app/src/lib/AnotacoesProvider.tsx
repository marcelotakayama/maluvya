import type { Anotacao, RespostaAnotacoes, RespostaOk } from '@maluvya/contrato';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useConta } from '@/lib/conta/ContaProvider';
import type { Resultado } from '@/lib/conta/tipos';
import { gravarCopia, lerCopia } from '@/lib/copiaLocal';

type Valor = {
  /** Sem a lista, escrever apagaria uma nota que ainda não apareceu. */
  carregadas: boolean;
  /** O que a pessoa escreveu na postura; '' = nada. */
  anotacao: (slug: string) => string;
  /** Texto vazio apaga. */
  salvar: (a: Anotacao) => Promise<Resultado>;
};

const Contexto = createContext<Valor | null>(null);

export function useAnotacoes(): Valor {
  const c = useContext(Contexto);
  if (!c) throw new Error('useAnotacoes fora do AnotacoesProvider');
  return c;
}

const com = (lista: readonly Anotacao[], { pose, texto }: Anotacao): Anotacao[] => [
  ...lista.filter((a) => a.pose !== pose),
  ...(texto.trim() ? [{ pose, texto: texto.trim() }] : []),
];

/** Anotações da pessoa nas posturas. No celular, a cópia no aparelho mostra as notas sem internet. */
export function AnotacoesProvider({ email, children }: { email: string | null; children: ReactNode }) {
  const { chamar } = useConta();
  const [lista, setLista] = useState<Anotacao[] | null>(null);

  useEffect(() => {
    if (!email) return;
    let vivo = true;
    void (async () => {
      const copia = await lerCopia('anotacoes', email);
      if (vivo && copia) setLista(copia);
      const r = await chamar<RespostaAnotacoes>('/anotacoes');
      if (!vivo || !r.ok) return;
      setLista(r.dados.anotacoes);
    })();
    return () => {
      vivo = false;
    };
  }, [chamar, email]);

  useEffect(() => {
    if (email && lista) void gravarCopia('anotacoes', email, lista);
  }, [email, lista]);

  const salvar = useCallback(
    async (a: Anotacao): Promise<Resultado> => {
      const r = await chamar<RespostaOk>('/anotacoes/salvar', a);
      if (!r.ok) return r;
      setLista((l) => com(l ?? [], a));
      return { ok: true };
    },
    [chamar],
  );

  const valor = useMemo(
    () => ({ carregadas: lista !== null, anotacao: (slug: string) => lista?.find((a) => a.pose === slug)?.texto ?? '', salvar }),
    [lista, salvar],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
