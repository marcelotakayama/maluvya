import type { Anotacao, Favoritos, Pratica, Pronta, RespostaPraticas, Sequencia } from '@maluvya/contrato';
import { File, Paths } from 'expo-file-system';

/** O que fica guardado no aparelho, para usar sem internet. */
export type Copias = {
  sequencias: Sequencia[];
  favoritos: Favoritos;
  prontas: Pronta[];
  praticas: RespostaPraticas;
  /** Práticas que a API ainda não recebeu. */
  praticasPendentes: Pratica[];
  anotacoes: Anotacao[];
};

/**
 * Cada cópia leva o e-mail da conta: a de uma pessoa nunca aparece para outra.
 * Falha de disco não atrapalha o uso com internet.
 */
const arquivo = (nome: keyof Copias) => new File(Paths.document, `${nome}.json`);

/** Quantas vezes as cópias foram apagadas: uma gravação que atravessou a saída não pode sobrar. */
let apagadas = 0;

export async function lerCopia<N extends keyof Copias>(nome: N, email: string): Promise<Copias[N] | null> {
  try {
    const f = arquivo(nome);
    if (!f.exists) return null;
    const d = JSON.parse(await f.text()) as { email: string; dados?: Copias[N] };
    return d.email === email ? (d.dados ?? null) : null;
  } catch {
    return null;
  }
}

export async function gravarCopia<N extends keyof Copias>(nome: N, email: string, dados: Copias[N]): Promise<void> {
  const antes = apagadas;
  try {
    await arquivo(nome).write(JSON.stringify({ email, dados }));
    if (antes !== apagadas) arquivo(nome).delete();
  } catch {
    // Sem cópia: só o uso sem internet fica de fora.
  }
}

export function apagarCopias(): void {
  apagadas += 1;
  for (const nome of ['sequencias', 'favoritos', 'prontas', 'praticas', 'praticasPendentes', 'anotacoes'] as const) {
    try {
      const f = arquivo(nome);
      if (f.exists) f.delete();
    } catch {
      // Nada a fazer: a cópia só é lida pela mesma conta.
    }
  }
}
