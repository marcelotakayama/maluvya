import { formatarDuracao, trocaDeLado } from '@maluvya/content';
import type { ItemSequencia } from '@maluvya/contrato';
import { poseDoSlug } from '@/lib/catalogo';

/** Postura recém-escolhida: já vem com os dois lados quando o passo a passo pede. */
export function itemDaPose(slug: string, duracao: number | null): ItemSequencia {
  const pose = poseDoSlug(slug);
  return { pose: slug, duracao, ...(pose && trocaDeLado(pose) && { lados: true }) };
}

/** "30 s", "30 s cada lado", "Sem tempo" ou "Dois lados". */
export function rotuloDoTempo({ duracao, lados }: ItemSequencia): string {
  if (duracao === null) return lados ? 'Dois lados' : 'Sem tempo';
  return lados ? `${formatarDuracao(duracao)} cada lado` : formatarDuracao(duracao);
}
