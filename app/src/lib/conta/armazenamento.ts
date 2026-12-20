import * as SecureStore from 'expo-secure-store';

/**
 * Armazenamento da sessão do Supabase no Android: SecureStore (cifrado com o
 * Keystore). A sessão passa de 2 KB, e alguns sistemas recusam valores grandes,
 * por isso ela é gravada em pedaços: `<chave>.n` guarda quantos são.
 * Só usado no nativo; a web nunca guarda token (cookie HttpOnly via BFF).
 */
const TAMANHO_PEDACO = 1800;

/** SecureStore aceita só letras, números, ".", "-" e "_" na chave. */
const base = (chave: string) => chave.replace(/[^A-Za-z0-9._-]/g, '_');

async function removeItem(chave: string): Promise<void> {
  const b = base(chave);
  const n = Number((await SecureStore.getItemAsync(`${b}.n`)) ?? 0);
  await SecureStore.deleteItemAsync(`${b}.n`);
  for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(`${b}.${i}`);
}

async function getItem(chave: string): Promise<string | null> {
  const b = base(chave);
  const n = await SecureStore.getItemAsync(`${b}.n`);
  if (!n) return null;
  const partes: string[] = [];
  for (let i = 0; i < Number(n); i++) {
    const p = await SecureStore.getItemAsync(`${b}.${i}`);
    if (p == null) return null; // gravação interrompida: trata como sem sessão
    partes.push(p);
  }
  return partes.join('');
}

async function setItem(chave: string, valor: string): Promise<void> {
  const b = base(chave);
  await removeItem(chave);
  const partes: string[] = [];
  for (let i = 0; i < valor.length; i += TAMANHO_PEDACO) partes.push(valor.slice(i, i + TAMANHO_PEDACO));
  for (let i = 0; i < partes.length; i++) await SecureStore.setItemAsync(`${b}.${i}`, partes[i] as string);
  // O contador vai por último: se algo falhar antes, a leitura não acha sessão pela metade.
  await SecureStore.setItemAsync(`${b}.n`, String(partes.length));
}

export const armazenamentoSeguro = { getItem, setItem, removeItem };
