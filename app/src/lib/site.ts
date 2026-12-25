import { caminhoNoIdioma, ETIQUETA_DO_IDIOMA, IDIOMAS, type Idioma } from '@maluvya/content';
import type { Metadata } from 'expo-router/server';

/** Endereço público do site, sem barra no fim. Vazio em dev. */
export const SITE = (process.env.EXPO_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');

/** A mesma página nos três idiomas, para os buscadores levarem cada pessoa à sua. */
const alternativas = (caminho: string) => ({
  ...Object.fromEntries(IDIOMAS.map((i) => [ETIQUETA_DO_IDIOMA[i], SITE + caminhoNoIdioma(caminho, i)])),
  'x-default': SITE + caminho,
});

/** Cabeçalho de uma página que os buscadores leem: sai pronto no HTML (o <Head> só age depois, no navegador). */
export function cabecalho(p: {
  titulo: string;
  descricao: string;
  /** Sem o idioma. */ caminho: string;
  /** Só para página que tem endereço em cada idioma. */ idioma?: Idioma;
  imagem?: string | null;
}): Metadata {
  const url = SITE + caminhoNoIdioma(p.caminho, p.idioma ?? 'pt');
  return {
    title: p.titulo,
    description: p.descricao,
    ...(SITE && { alternates: { canonical: url, ...(p.idioma && { languages: alternativas(p.caminho) }) } }),
    openGraph: {
      title: p.titulo,
      description: p.descricao,
      type: 'website',
      siteName: 'Maluvya',
      locale: ETIQUETA_DO_IDIOMA[p.idioma ?? 'pt'].replace('-', '_'),
      ...(SITE && { url }),
      ...(SITE && p.imagem && { images: { url: SITE + p.imagem } }),
    },
  };
}

/** Página pessoal ou de link: fora dos buscadores. */
export const foraDosBuscadores = (titulo: string): Metadata => ({ title: `${titulo} · Maluvya`, robots: { index: false } });
