import { idiomaPreferido, type Idioma } from '@maluvya/content';
import { getLocales } from 'expo-localization';

export const idiomaDoAparelho = (): Idioma => idiomaPreferido(getLocales().map((l) => l.languageCode));
