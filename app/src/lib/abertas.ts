import { semIdioma } from '@maluvya/content';
import { Platform } from 'react-native';

/** Na web, a biblioteca abre sem conta: a lista e o passo a passo. No celular, tudo pede conta. */
export const abertaSemConta = (caminho: string): boolean => {
  const pagina = semIdioma(caminho);
  return Platform.OS === 'web' && (pagina === '/posturas' || pagina.startsWith('/pose/'));
};
