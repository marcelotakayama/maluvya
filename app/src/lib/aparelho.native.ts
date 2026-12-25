import { File, Paths } from 'expo-file-system';

export type EscolhaDoAparelho = 'som' | 'tema' | 'idioma';

const arquivo = (nome: EscolhaDoAparelho) => new File(Paths.document, `escolha-${nome}.txt`);

/** Lida na hora, sem esperar: o tema precisa estar certo já na primeira tela. */
export function lerEscolha(nome: EscolhaDoAparelho): string | null {
  try {
    const f = arquivo(nome);
    return f.exists ? f.textSync() : null;
  } catch {
    return null;
  }
}

export function gravarEscolha(nome: EscolhaDoAparelho, valor: string): void {
  try {
    arquivo(nome).writeSync(valor);
  } catch {
    // Vale só até fechar o app.
  }
}
