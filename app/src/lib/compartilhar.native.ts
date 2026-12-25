import { Share } from 'react-native';
import { SITE } from '@/lib/site';
import { t } from '@/lib/idioma';

/** null: esta versão do app não sabe o endereço do site (EXPO_PUBLIC_SITE_URL). */
export const enderecoNoSite = (caminho: string): string | null => (SITE ? SITE + caminho : null);

export async function compartilhar(titulo: string, endereco: string): Promise<string | null> {
  try {
    await Share.share({ title: titulo, message: `${titulo}\n${endereco}` });
    return null;
  } catch {
    return t('Não foi possível compartilhar.');
  }
}
