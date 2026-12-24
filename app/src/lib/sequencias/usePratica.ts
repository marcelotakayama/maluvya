import {
  andar,
  anterior,
  continuar,
  encerrar,
  iniciarPratica,
  montarEtapas,
  pausar,
  proxima,
  segundosRestantes,
  tempoNaEtapa,
  type ItemPratica,
  type Pratica,
} from '@maluvya/content';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

/** Relógio que só anda para a frente: acertar a hora do aparelho não mexe na prática. */
const relogio = () => performance.now();

/**
 * Prática em andamento. As regras estão em content/src/pratica.ts; aqui só se bate o relógio.
 * Sair do app pausa: ninguém volta e descobre que as posturas passaram sem ela.
 */
export function usePratica(itens: readonly ItemPratica[], descanso: number | null) {
  const etapas = useMemo(() => montarEtapas(itens, descanso), [itens, descanso]);
  const [{ pratica, agora }, setEstado] = useState(() => {
    const t = relogio();
    return { pratica: iniciarPratica(t), agora: t };
  });

  const mudar = useCallback(
    (f: (p: Pratica, agora: number) => Pratica) => {
      const t = relogio();
      // Sempre acerta o relógio antes: um toque no fim do tempo age na etapa que está valendo.
      setEstado((e) => ({ pratica: f(andar(e.pratica, etapas, t), t), agora: t }));
    },
    [etapas],
  );

  const andando = pratica.desde !== null;
  useEffect(() => {
    if (!andando) return;
    const i = setInterval(() => mudar((p) => p), 200);
    return () => clearInterval(i);
  }, [andando, mudar]);

  useEffect(() => {
    const s = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') mudar(pausar);
    });
    return () => s.remove();
  }, [mudar]);

  return {
    pratica,
    etapa: etapas[pratica.etapa]!,
    andando,
    restantes: segundosRestantes(pratica, etapas, agora),
    decorridos: tempoNaEtapa(pratica, agora) / 1000,
    pausar: () => mudar(pausar),
    continuar: () => mudar(continuar),
    proxima: () => mudar((p, t) => proxima(p, etapas, t)),
    anterior: () => mudar((p, t) => anterior(p, etapas, t)),
    encerrar: () => mudar((p, t) => encerrar(p, etapas, t)),
    recomecar: () => setEstado(() => ({ pratica: iniciarPratica(relogio()), agora: relogio() })),
  };
}
