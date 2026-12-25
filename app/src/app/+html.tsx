import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import { ETIQUETA_DO_IDIOMA } from '@maluvya/content';
import { idiomaAtual } from '@/lib/idioma';
import { cssDoTema, scriptDoTema } from '@/theme/css';
import { paletas } from '@/theme/paleta';

/**
 * HTML raiz da web estática (só roda no build web, em Node).
 * SDK 58: headNodes traz estilos e metadados; bodyNodes traz fontes e os bundles
 * de hidratação. Sem eles a página fica sem estilo e sem interação.
 */
export default function Root({ children }: PropsWithChildren) {
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();
  return (
    <html lang={ETIQUETA_DO_IDIOMA[idiomaAtual()]} {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content={paletas.claro.papel} />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={paletas.escuro.papel} />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: cssDoTema }} />
        <script dangerouslySetInnerHTML={{ __html: scriptDoTema }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
