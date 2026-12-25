/**
 * Página que a pessoa pediu antes de o login aparecer (ex.: praticar uma postura). Fica só na
 * memória, nunca na URL: assim ninguém monta um link de login que leva para outro lugar.
 */
let destino: string | null = null;

export function guardarDestino(caminho: string): void {
  destino = caminho;
}

export const lerDestino = (): string => destino ?? '/';

export function esquecerDestino(): void {
  destino = null;
}
