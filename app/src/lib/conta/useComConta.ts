import { router } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { useConta } from './ContaProvider';
import { guardarDestino } from './destino';

type Pedido = { destino: string; fazer: () => void };

/**
 * Faz o que precisa de conta. Sem ela, leva ao login e, depois de entrar, para `destino`.
 * As posturas abrem antes de a sessão ser lida: um toque nessa hora espera a resposta.
 */
export function useComConta() {
  const { estado } = useConta();
  const { status } = estado;
  const [esperando, setEsperando] = useState<Pedido | null>(null);

  const seguir = useEffectEvent(({ destino, fazer }: Pedido) => {
    if (status === 'logado') return fazer();
    guardarDestino(destino);
    router.push('/conta/entrar');
  });
  useEffect(() => {
    if (!esperando || status === 'carregando') return;
    seguir(esperando);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o pedido foi atendido: não pode rodar de novo
    setEsperando(null);
  }, [esperando, status]);

  return (destino: string, fazer: () => void) => setEsperando({ destino, fazer });
}
