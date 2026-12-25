import type { Pose } from './schema.ts';

/**
 * Sequências e prática guiada: contas de tempo e o relógio da prática. Tudo puro: quem chama
 * passa a hora (`agora`, em ms, de um relógio que só anda para a frente), então um atraso do
 * aparelho não atrasa a prática, e os testes não precisam esperar.
 */

/**
 * Tempos em segundos. `duracao` null = sem tempo: a pessoa avança sozinha. `lados`: a postura é
 * feita dos dois lados, com o tempo inteiro em cada um.
 */
export type ItemPratica = { pose: string; duracao: number | null; lados?: boolean };

/** Mesmos limites da API (backend/src/dominio/sequencias/regras.ts), para os botões pararem neles. */
export const TEMPO_MIN = 5;
export const TEMPO_MAX = 1800;

// ---------------------------------------------------------------------------
// Montagem da sequência
// ---------------------------------------------------------------------------

/** Um toque em + ou −: de 5 em 5 segundos até 1 minuto, depois de 15 em 15. Abaixo do mínimo, sem tempo. */
export function ajustarTempo(tempo: number | null, sentido: 1 | -1): number | null {
  if (tempo === null) return sentido === 1 ? TEMPO_MIN : null;
  const passo = tempo < 60 || (tempo === 60 && sentido === -1) ? 5 : 15;
  const novo = tempo + passo * sentido;
  return novo < TEMPO_MIN ? null : Math.min(novo, TEMPO_MAX);
}

/** Tempo que todas as posturas têm em comum, ou 'varia'. Lista vazia não tem tempo. */
export function tempoComum(itens: readonly ItemPratica[]): number | null | 'varia' {
  const primeiro = itens[0]?.duracao ?? null;
  return itens.every((i) => i.duracao === primeiro) ? primeiro : 'varia';
}

/** A postura pede para repetir do outro lado? O passo a passo diz ("troque de lado"). */
export const trocaDeLado = (pose: Pick<Pose, 'passos'>): boolean => pose.passos.some((p) => /\btroque\b/i.test(p));

/** Quanto a postura leva, com os dois lados e a troca entre eles; null = sem tempo. */
export const tempoDoItem = ({ duracao, lados }: ItemPratica): number | null => (duracao === null || !lados ? duracao : duracao * 2 + TROCA);

/** Leva o item da posição `de` para a posição `para`. */
export function moverItem<T>(lista: readonly T[], de: number, para: number): T[] {
  const nova = [...lista];
  const [item] = nova.splice(de, 1);
  if (item !== undefined) nova.splice(para, 0, item);
  return nova;
}

/** Duração prevista em segundos; null se alguma postura não tem tempo. */
export function duracaoPrevista(itens: readonly ItemPratica[], descanso: number | null): number | null {
  let total = Math.max(0, itens.length - 1) * (descanso ?? 0);
  for (const i of itens) {
    const tempo = tempoDoItem(i);
    if (tempo === null) return null;
    total += tempo;
  }
  return total;
}

/** 45 -> "45 s"; 90 -> "1 min 30 s"; 3600 -> "1 h". */
export function formatarDuracao(segundos: number): string {
  const s = Math.round(segundos);
  const partes = [
    [Math.floor(s / 3600), 'h'],
    [Math.floor((s % 3600) / 60), 'min'],
    [s % 60, 's'],
  ] as const;
  return (
    partes
      .filter(([n]) => n > 0)
      .map(([n, u]) => `${n} ${u}`)
      .join(' ') || '0 s'
  );
}

/** 65 -> "1:05". */
export const formatarRelogio = (segundos: number): string =>
  `${Math.floor(segundos / 60)}:${String(Math.floor(segundos % 60)).padStart(2, '0')}`;

/** "6 posturas · 4 min 30 s", ou "· no seu ritmo" se alguma não tem tempo. */
export function resumoDaSequencia(itens: readonly ItemPratica[], descanso: number | null): string {
  const previsto = duracaoPrevista(itens, descanso);
  return `${itens.length} ${itens.length === 1 ? 'postura' : 'posturas'} · ${previsto === null ? 'no seu ritmo' : formatarDuracao(previsto)}`;
}

// ---------------------------------------------------------------------------
// Prática
// ---------------------------------------------------------------------------

/**
 * `indice`: a postura da etapa; no preparo e no descanso, a que vem a seguir. `lado`: qual dos
 * dois lados, na postura que tem os dois. `troca`: os segundos para mudar de um lado para o outro.
 */
export type Etapa = { tipo: 'preparo' | 'postura' | 'troca' | 'descanso'; indice: number; duracao: number | null; lado?: 1 | 2 };

export type Pratica = {
  etapa: number;
  /** Tempo já gasto na etapa antes da última pausa (ms). */
  gasto: number;
  /** Quando o relógio voltou a andar; null = pausado. */
  desde: number | null;
  /** Posturas feitas (posições na sequência, sem repetir). */
  feitas: number[];
  posturasMs: number;
  /** Descanso e troca de lado. */
  descansoMs: number;
  fim: boolean;
};

export type ResumoPratica = { totalMs: number; posturasMs: number; descansoMs: number; feitas: number; total: number };

/** Tempo para se posicionar antes da primeira postura, quando ela tem tempo. */
export const PREPARO = 5;
/** Tempo para trocar de lado numa postura com tempo. */
export const TROCA = 5;

export function montarEtapas(itens: readonly ItemPratica[], descanso: number | null): Etapa[] {
  const etapas: Etapa[] = [];
  itens.forEach((item, indice) => {
    if (indice === 0 && item.duracao !== null) etapas.push({ tipo: 'preparo', indice, duracao: PREPARO });
    if (indice > 0 && descanso !== null) etapas.push({ tipo: 'descanso', indice, duracao: descanso });
    if (!item.lados) return void etapas.push({ tipo: 'postura', indice, duracao: item.duracao });
    etapas.push({ tipo: 'postura', indice, duracao: item.duracao, lado: 1 });
    if (item.duracao !== null) etapas.push({ tipo: 'troca', indice, duracao: TROCA });
    etapas.push({ tipo: 'postura', indice, duracao: item.duracao, lado: 2 });
  });
  return etapas;
}

export const iniciarPratica = (agora: number): Pratica => ({
  etapa: 0,
  gasto: 0,
  desde: agora,
  feitas: [],
  posturasMs: 0,
  descansoMs: 0,
  fim: false,
});

/** Tempo na etapa atual (ms), sem contar as pausas. */
export const tempoNaEtapa = (p: Pratica, agora: number): number => p.gasto + (p.desde === null ? 0 : Math.max(0, agora - p.desde));

/** Segundos que faltam na etapa, para mostrar na tela; null = etapa sem tempo. */
export function segundosRestantes(p: Pratica, etapas: readonly Etapa[], agora: number): number | null {
  const duracao = etapas[p.etapa]?.duracao ?? null;
  return duracao === null ? null : Math.max(0, Math.ceil(duracao - tempoNaEtapa(p, agora) / 1000));
}

/** Sai da etapa atual para `destino`, somando o tempo dela. Pausado continua pausado. */
function irPara(p: Pratica, etapas: readonly Etapa[], destino: number, agora: number, feita: boolean): Pratica {
  const atual = etapas[p.etapa];
  const ms = tempoNaEtapa(p, agora);
  const fim = destino >= etapas.length;
  // Com dois lados, a postura só está feita no segundo.
  const terminou = feita && atual?.tipo === 'postura' && atual.lado !== 1;
  return {
    etapa: fim ? p.etapa : destino,
    gasto: 0,
    desde: fim || p.desde === null ? null : agora,
    feitas: terminou && !p.feitas.includes(atual.indice) ? [...p.feitas, atual.indice] : p.feitas,
    posturasMs: p.posturasMs + (atual?.tipo === 'postura' ? ms : 0),
    descansoMs: p.descansoMs + (atual?.tipo === 'descanso' || atual?.tipo === 'troca' ? ms : 0),
    fim,
  };
}

/** Avança sozinho as etapas cujo tempo acabou, sem perder o que passou do ponto. */
export function andar(p: Pratica, etapas: readonly Etapa[], agora: number): Pratica {
  let atual = p;
  while (!atual.fim && atual.desde !== null) {
    const duracao = etapas[atual.etapa]?.duracao ?? null;
    if (duracao === null) break;
    const acabaEm = atual.desde + duracao * 1000 - atual.gasto;
    if (agora < acabaEm) break;
    atual = irPara(atual, etapas, atual.etapa + 1, acabaEm, true);
  }
  return atual;
}

export function pausar(p: Pratica, agora: number): Pratica {
  return p.desde === null ? p : { ...p, gasto: tempoNaEtapa(p, agora), desde: null };
}

export function continuar(p: Pratica, agora: number): Pratica {
  return p.fim || p.desde !== null ? p : { ...p, desde: agora };
}

/** Postura com tempo conta como feita se a pessoa ficou pelo menos metade dele. */
const ficouBastante = (p: Pratica, etapas: readonly Etapa[], agora: number): boolean => {
  const duracao = etapas[p.etapa]?.duracao ?? null;
  return duracao !== null && tempoNaEtapa(p, agora) >= duracao * 500;
};

/** Toque em "Próxima" (ou "Pular descanso"). Sem tempo definido, avançar é dizer que terminou a postura. */
export function proxima(p: Pratica, etapas: readonly Etapa[], agora: number): Pratica {
  if (p.fim) return p;
  const semTempo = etapas[p.etapa]?.duracao === null;
  return irPara(p, etapas, p.etapa + 1, agora, semTempo || ficouBastante(p, etapas, agora));
}

/** Volta para a postura (ou o lado) anterior, pulando o descanso; na primeira, recomeça a postura. */
export function anterior(p: Pratica, etapas: readonly Etapa[], agora: number): Pratica {
  if (p.fim) return p;
  const posturas = etapas.flatMap((e, n) => (e.tipo === 'postura' ? [n] : []));
  const destino = posturas.filter((n) => n < p.etapa).at(-1) ?? posturas[0]!;
  return irPara(p, etapas, destino, agora, false);
}

/** Termina antes da hora: a postura em andamento só conta se já passou da metade. */
export function encerrar(p: Pratica, etapas: readonly Etapa[], agora: number): Pratica {
  return p.fim ? p : irPara(p, etapas, etapas.length, agora, ficouBastante(p, etapas, agora));
}

export const resumir = (p: Pratica, total: number): ResumoPratica => ({
  totalMs: p.posturasMs + p.descansoMs,
  posturasMs: p.posturasMs,
  descansoMs: p.descansoMs,
  feitas: p.feitas.length,
  total,
});
