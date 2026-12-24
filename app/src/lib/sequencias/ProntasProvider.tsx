import type { RespostaProntas } from '@maluvya/contrato';
import { createContext, useContext, type ReactNode } from 'react';
import { useCarga, useRecarregarAoFocar, type Recurso } from '@/lib/useRecurso';

const Contexto = createContext<Recurso<RespostaProntas> | null>(null);

/** As sequências prontas, uma lista só para a aba, o detalhe e a prática. Carrega quando uma dessas telas abre. */
export function ProntasProvider({ children }: { children: ReactNode }) {
  return <Contexto.Provider value={useCarga<RespostaProntas>('/publicacoes')}>{children}</Contexto.Provider>;
}

export function useProntas(): Recurso<RespostaProntas> {
  const c = useContext(Contexto);
  if (!c) throw new Error('useProntas fora do ProntasProvider');
  useRecarregarAoFocar(c.recarregar);
  return c;
}
