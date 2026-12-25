type Armazem = {
  getItem(chave: string): Promise<string | null>;
  setItem(chave: string, valor: string): Promise<void>;
  removeItem(chave: string): Promise<void>;
};

/**
 * A sessão no aparelho, sem deixar uma resposta atrasada desfazer a saída: quem começou um pedido
 * antes de `apagar` leva a `vez` daquele momento, e a gravação com `vez` antiga é ignorada.
 * Escritas vão em fila: gravar e apagar são em pedaços e não podem se misturar.
 */
export function criarSessaoGuardada<S>(armazem: Armazem, chave: string, limparCopias: () => void) {
  let saidas = 0;
  let fila: Promise<void> = Promise.resolve();
  const emFila = (fazer: () => Promise<void>): Promise<void> => {
    const feito = fila.then(fazer);
    fila = feito.catch(() => {});
    return feito;
  };
  return {
    vez: () => saidas,
    async ler(): Promise<S | null> {
      try {
        const texto = await armazem.getItem(chave);
        return texto ? (JSON.parse(texto) as S) : null;
      } catch {
        return null;
      }
    },
    gravar: (s: S, vez: number): Promise<void> =>
      emFila(async () => {
        if (vez === saidas) await armazem.setItem(chave, JSON.stringify(s));
      }),
    async apagar(): Promise<void> {
      saidas += 1;
      limparCopias();
      await emFila(() => armazem.removeItem(chave));
      // De novo: uma lista que já estava na tela pode ter sido copiada enquanto isso.
      limparCopias();
    },
  };
}
