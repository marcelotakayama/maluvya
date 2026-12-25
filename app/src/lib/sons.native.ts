import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export type Som = 'bip' | 'troca';

const ARQUIVOS: Record<Som, number> = {
  bip: require('../../assets/sons/bip.wav') as number,
  troca: require('../../assets/sons/troca.wav') as number,
};

let tocadores: Record<Som, AudioPlayer> | null = null;

/** Os sons tocam junto com a música da pessoa e respeitam o modo silencioso. */
export function prepararSons(): void {
  if (tocadores) return;
  setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: false, shouldPlayInBackground: false }).catch(() => {});
  tocadores = { bip: createAudioPlayer(ARQUIVOS.bip), troca: createAudioPlayer(ARQUIVOS.troca) };
}

export function tocar(som: Som): void {
  const t = tocadores?.[som];
  t?.seekTo(0)
    .then(() => t.play())
    .catch(() => {});
}
