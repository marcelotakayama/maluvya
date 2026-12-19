/** Minúsculo, sem acentos, espaços colapsados. Usado na busca e na detecção de duplicatas. */
export function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** "Meio espacato" -> "meio-espacato" */
export function slugificar(s: string): string {
  return normalizar(s).replace(/ /g, '-');
}
