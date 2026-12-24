/** UUID v4 para o que nasce no app. Só identifica, não protege nada: `Math.random` basta onde não há `crypto.randomUUID`. */
export function novoId(): string {
  const nativo = globalThis.crypto?.randomUUID?.();
  if (nativo) return nativo;
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const n = Math.floor(Math.random() * 16);
    return (c === 'x' ? n : (n & 3) | 8).toString(16);
  });
}
