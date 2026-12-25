import type { RespostaProntas } from '@maluvya/contrato';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { gravarCopia, lerCopia } from '@/lib/copiaLocal';
import { useCarga, useRecarregarAoFocar, type Recurso } from '@/lib/useRecurso';

const Contexto = createContext<Recurso<RespostaProntas> | null>(null);

/**
 * As sequências prontas, uma lista só para a aba, os favoritos, o detalhe e a prática. Carrega quando
 * uma dessas telas abre. No celular, a cópia no aparelho aparece até a API responder, ou sem internet.
 */
export function ProntasProvider({ email, children }: { email: string | null; children: ReactNode }) {
  const carga = useCarga<RespostaProntas>('/publicacoes');
  const [copia, setCopia] = useState<RespostaProntas | null>(null);

  useEffect(() => {
    if (!email) return;
    let vivo = true;
    void (async () => {
      const prontas = await lerCopia('prontas', email);
      if (vivo && prontas) setCopia({ prontas });
    })();
    return () => {
      vivo = false;
    };
  }, [email]);

  useEffect(() => {
    if (email && carga.dados) void gravarCopia('prontas', email, carga.dados.prontas);
  }, [email, carga.dados]);

  const valor = useMemo(() => ({ ...carga, dados: carga.dados ?? copia }), [carga, copia]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useProntas(): Recurso<RespostaProntas> {
  const c = useContext(Contexto);
  if (!c) throw new Error('useProntas fora do ProntasProvider');
  useRecarregarAoFocar(c.recarregar);
  return c;
}
