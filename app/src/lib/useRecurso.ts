import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useConta } from '@/lib/conta/ContaProvider';
import type { CodigoErro } from '@/lib/conta/tipos';
import { useEnvio } from '@/lib/conta/useEnvio';

export type Recurso<T> = {
  dados: T | null;
  erro: CodigoErro | null;
  /** O que está na tela ainda é da rota anterior. */
  desatualizado: boolean;
  recarregar: () => Promise<void>;
  /** Troca os dados pelo que uma ação devolveu. */
  definir: (dados: T) => void;
};

/** Dados de uma rota GET da API. Uma resposta atrasada nunca passa por cima de uma mais nova. */
export function useCarga<T>(rota: string): Recurso<T> {
  const { chamar } = useConta();
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<CodigoErro | null>(null);
  const [lida, setLida] = useState(rota);
  const pedido = useRef(0);

  const recarregar = useCallback(async () => {
    const n = ++pedido.current;
    const r = await chamar<T>(rota);
    if (n !== pedido.current) return;
    setLida(rota);
    setErro(r.ok ? null : r.erro);
    if (r.ok) setDados(r.dados);
  }, [chamar, rota]);

  const definir = useCallback((d: T) => {
    pedido.current += 1;
    setDados(d);
    setErro(null);
  }, []);

  return useMemo(
    () => ({ dados, erro, desatualizado: lida !== rota, recarregar, definir }),
    [dados, erro, lida, rota, recarregar, definir],
  );
}

/** Recarrega toda vez que a tela volta a aparecer e, se pedido, a cada `intervalo` ms. */
export function useRecarregarAoFocar(recarregar: () => Promise<void>, intervalo?: number) {
  useFocusEffect(
    useCallback(() => {
      void recarregar();
      if (!intervalo) return;
      const t = setInterval(() => void recarregar(), intervalo);
      return () => clearInterval(t);
    }, [recarregar, intervalo]),
  );
}

export function useRecurso<T>(rota: string, intervalo?: number): Recurso<T> {
  const r = useCarga<T>(rota);
  useRecarregarAoFocar(r.recarregar, intervalo);
  return r;
}

/** `useEnvio` com a chamada à API: manda, e entrega a resposta em `aoDar`. */
export function useAcao() {
  const { chamar } = useConta();
  const envio = useEnvio();
  const mandar = <T>(rota: string, corpo: unknown, aoDar?: (dados: T) => void) =>
    envio.enviar(async () => {
      const r = await chamar<T>(rota, corpo);
      if (r.ok) aoDar?.(r.dados);
      return r;
    });
  return { ...envio, mandar };
}
