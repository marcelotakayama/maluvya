import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** Aparelho e versão do app: sem isso, quase todo erro vira uma pergunta a mais. */
export function contextoDoAparelho(antes = ''): string {
  const aparelho = Platform.OS === 'web' ? navigator.userAgent : `${Platform.OS} ${Platform.Version}`;
  return `${antes}app ${Constants.expoConfig?.version ?? '?'} · ${aparelho}`.slice(0, 200);
}
