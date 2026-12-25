/** Sons leves da prática: um bip em cada um dos segundos finais e um toque de duas notas na troca. */
export type Som = 'bip' | 'troca';

type Nota = { hz: number; em: number; dura: number };
const NOTAS: Record<Som, Nota[]> = {
  bip: [{ hz: 660, em: 0, dura: 0.14 }],
  troca: [
    { hz: 523.25, em: 0, dura: 0.35 },
    { hz: 783.99, em: 0.13, dura: 0.6 },
  ],
};

let contexto: AudioContext | null = null;

/** O navegador só libera som depois de um toque: chame ao começar a prática. */
export function prepararSons(): void {
  try {
    contexto ??= new AudioContext();
    void contexto.resume();
  } catch {
    // Sem áudio neste navegador: a prática segue em silêncio.
  }
}

/** Web: as notas são geradas na hora, sem arquivo. No celular, ver sons.native.ts. */
export function tocar(som: Som): void {
  if (contexto?.state !== 'running') return;
  const agora = contexto.currentTime;
  for (const { hz, em, dura } of NOTAS[som]) {
    const nota = contexto.createOscillator();
    const volume = contexto.createGain();
    nota.frequency.value = hz;
    volume.gain.setValueAtTime(0.0001, agora + em);
    volume.gain.exponentialRampToValueAtTime(0.18, agora + em + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.0001, agora + em + dura);
    nota.connect(volume).connect(contexto.destination);
    nota.start(agora + em);
    nota.stop(agora + em + dura);
  }
}
