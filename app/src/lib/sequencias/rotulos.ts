import { formatarDuracao } from '@maluvya/content';
import type { ItemSequencia } from '@maluvya/contrato';

/** "30 s", "30 s cada lado", "Sem tempo" ou "Dois lados". */
export function rotuloDoTempo({ duracao, lados }: ItemSequencia): string {
  if (duracao === null) return lados ? 'Dois lados' : 'Sem tempo';
  return lados ? `${formatarDuracao(duracao)} cada lado` : formatarDuracao(duracao);
}
