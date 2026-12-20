/** Tempo máximo de uma chamada ao servidor de contas antes de desistir. */
export const PRAZO_MS = 15_000;

/**
 * fetch com prazo. Sem isso, um servidor inalcançável (firewall, outra rede)
 * deixa o botão girando para sempre. Usa AbortController + setTimeout porque
 * AbortSignal.timeout não existe em todo runtime do React Native.
 */
export const fetchComPrazo: typeof fetch = (entrada, init) => {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), PRAZO_MS);
  init?.signal?.addEventListener('abort', () => controle.abort());
  return fetch(entrada, { ...init, signal: controle.signal }).finally(() => clearTimeout(timer));
};
