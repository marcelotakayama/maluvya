/** Hash em hexadecimal minúsculo (Web Crypto: existe no Deno e no Node). */
export async function hashHex(algoritmo: 'SHA-1' | 'SHA-256', texto: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest(algoritmo, new TextEncoder().encode(texto)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
