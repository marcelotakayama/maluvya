import { Platform } from 'react-native';

/** Na web, a biblioteca abre sem conta: a lista e o passo a passo. No celular, tudo pede conta. */
export const abertaSemConta = (caminho: string): boolean =>
  Platform.OS === 'web' && (caminho === '/posturas' || caminho.startsWith('/pose/'));
