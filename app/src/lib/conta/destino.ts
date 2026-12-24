import { Platform } from 'react-native';

/**
 * Página que a pessoa pediu antes de o login aparecer (ex.: link de uma postura). Fica só na
 * memória, nunca na URL: assim ninguém monta um link de login que leva para outro lugar.
 */
let destino: string | null = null;

export function guardarDestino(caminho: string): void {
  destino = Platform.OS === 'web' ? caminho + window.location.search : caminho;
}

export const lerDestino = (): string => destino ?? '/';

export function esquecerDestino(): void {
  destino = null;
}
