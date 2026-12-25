import { idiomaPreferido, type Idioma } from '@maluvya/content';

/** Web: a lista de idiomas do navegador. No celular: doAparelho.native.ts. */
export const idiomaDoAparelho = (): Idioma => idiomaPreferido(navigator.languages ?? [navigator.language]);
