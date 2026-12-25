/** Uma conferência por vez, e a mesma resposta por `validadeMs`: pedidos demais não viram trabalho demais. */
export function reaproveitar<T>(conferir: () => Promise<T>, validadeMs: number, agora: () => number = Date.now): () => Promise<T> {
  let ultima: { resposta: Promise<T>; ate: number } | null = null;
  return () => {
    if (!ultima || agora() >= ultima.ate) {
      const esta = { resposta: conferir(), ate: Infinity };
      ultima = esta;
      // A validade conta do fim: uma conferência lenta não deixa outra começar no meio dela.
      const fim = () => void (esta.ate = agora() + validadeMs);
      esta.resposta.then(fim, fim);
    }
    return ultima.resposta;
  };
}
