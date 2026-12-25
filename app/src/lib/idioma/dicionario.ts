import { ROTULOS_TRADUZIDOS, type IdiomaTraduzido } from '@maluvya/content';
import en from './en';
import es from './es';

const rotulos = (qual: 0 | 1) => Object.fromEntries(Object.entries(ROTULOS_TRADUZIDOS).map(([pt, par]) => [pt, par[qual]]));

/** Texto em português -> tradução. */
export const DICIONARIO: Record<IdiomaTraduzido, Record<string, string>> = {
  en: { ...rotulos(0), ...en },
  es: { ...rotulos(1), ...es },
};
