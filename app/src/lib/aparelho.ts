/** Escolhas que valem para este aparelho, não para a conta. */
export type EscolhaDoAparelho = 'som' | 'tema' | 'idioma';

/** Web: localStorage. No celular, um arquivo (aparelho.native.ts). Navegador que bloqueia fica no padrão. */
export function lerEscolha(nome: EscolhaDoAparelho): string | null {
  try {
    return localStorage.getItem(`maluvya:${nome}`);
  } catch {
    return null;
  }
}

export function gravarEscolha(nome: EscolhaDoAparelho, valor: string): void {
  try {
    localStorage.setItem(`maluvya:${nome}`, valor);
  } catch {
    // Vale só até fechar a página.
  }
}
