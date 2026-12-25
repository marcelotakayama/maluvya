import { t } from '@/lib/idioma';
/** Endereço da página no site. Na web, o de onde o app está aberto. */
export const enderecoNoSite = (caminho: string): string | null => window.location.origin + caminho;

/** Abre o compartilhar do navegador ou, sem ele, copia o endereço. Devolve o que dizer à pessoa. */
export async function compartilhar(titulo: string, endereco: string): Promise<string | null> {
  try {
    if (navigator.share) {
      await navigator.share({ title: titulo, url: endereco });
      return null;
    }
    await navigator.clipboard.writeText(endereco);
    return t('Link copiado.');
  } catch (e) {
    // Fechou a janela de compartilhar: não é erro.
    return (e as Error).name === 'AbortError' ? null : t('Não foi possível copiar o link.');
  }
}
