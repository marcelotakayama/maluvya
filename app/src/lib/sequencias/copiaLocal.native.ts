import type { Sequencia } from '@maluvya/contrato';
import { File, Paths } from 'expo-file-system';

/**
 * Cópia das sequências no aparelho, para praticar sem internet. Leva o e-mail da conta: a cópia
 * de uma pessoa nunca aparece para outra. Falha de disco não atrapalha o uso com internet.
 */
const arquivo = () => new File(Paths.document, 'sequencias.json');

export async function lerCopia(email: string): Promise<Sequencia[] | null> {
  try {
    const f = arquivo();
    if (!f.exists) return null;
    const d = JSON.parse(await f.text()) as { email: string; sequencias: Sequencia[] };
    return d.email === email ? d.sequencias : null;
  } catch {
    return null;
  }
}

export async function gravarCopia(email: string, sequencias: Sequencia[]): Promise<void> {
  try {
    await arquivo().write(JSON.stringify({ email, sequencias }));
  } catch {
    // Sem cópia: só o uso sem internet fica de fora.
  }
}

export function apagarCopia(): void {
  try {
    const f = arquivo();
    if (f.exists) f.delete();
  } catch {
    // Nada a fazer: a cópia só é lida pela mesma conta.
  }
}
