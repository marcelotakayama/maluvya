import { idiomaDoCaminho, IDIOMAS, type Idioma } from '@maluvya/content';

export type Fontes = {
  /** O que a pessoa escolheu neste aparelho. */ escolha: string | null;
  daConta: Idioma | null;
  /** O da página por onde a visita começou (web). */ daVisita: Idioma | null;
};

const PUBLICAS = ['/posturas', '/termos', '/privacidade', '/excluir-conta'];

/** Páginas que os buscadores leem: nelas, sem escolha, vale o idioma do endereço, e não o do aparelho. */
const publica = (caminho: string) => PUBLICAS.includes(caminho) || caminho.startsWith('/pose/');

/**
 * Que idioma usar numa página: o do endereço; senão, o que a pessoa escolheu, o da conta, o da visita
 * e o do aparelho, nesta ordem.
 */
export function idiomaDaPagina(caminho: string, { escolha, daConta, daVisita }: Fontes, doAparelho: () => Idioma): Idioma {
  return idiomaDoCaminho(caminho) ?? IDIOMAS.find((i) => i === escolha) ?? daConta ?? daVisita ?? (publica(caminho) ? 'pt' : doAparelho());
}
