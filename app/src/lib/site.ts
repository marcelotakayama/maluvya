import type { Metadata } from 'expo-router/server';

/** Endereço público do site, sem barra no fim. Vazio em dev. */
export const SITE = (process.env.EXPO_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');

/** Cabeçalho de uma página que os buscadores leem: sai pronto no HTML (o <Head> só age depois, no navegador). */
export function cabecalho(p: { titulo: string; descricao: string; caminho: string; imagem?: string | null }): Metadata {
  return {
    title: p.titulo,
    description: p.descricao,
    ...(SITE && { alternates: { canonical: SITE + p.caminho } }),
    openGraph: {
      title: p.titulo,
      description: p.descricao,
      type: 'website',
      siteName: 'Maluvya',
      locale: 'pt_BR',
      ...(SITE && { url: SITE + p.caminho }),
      ...(SITE && p.imagem && { images: { url: SITE + p.imagem } }),
    },
  };
}

/** Página pessoal ou de link: fora dos buscadores. */
export const foraDosBuscadores = (titulo: string): Metadata => ({ title: `${titulo} · Maluvya`, robots: { index: false } });
