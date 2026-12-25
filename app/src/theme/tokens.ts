import type { Tipo } from '@maluvya/content';

import { cor } from './tema';

export { cor, criarEstilos } from './tema';

/** Fundo do tile conforme o primeiro tipo da pose. Sempre com `cor.contorno` por cima. */
export const tomDoTipo: Readonly<Record<Tipo, string>> = {
  get alongamento() {
    return cor.agua;
  },
  get forca() {
    return cor.azulClaro;
  },
  get mobilidade() {
    return cor.pessego;
  },
  get equilibrio() {
    return cor.lilas;
  },
};

export const fonte = {
  nome: 'YoungSerif_400Regular',
  texto: 'AtkinsonHyperlegibleNext_400Regular',
  italico: 'AtkinsonHyperlegibleNext_400Regular_Italic',
  semi: 'AtkinsonHyperlegibleNext_600SemiBold',
  negrito: 'AtkinsonHyperlegibleNext_700Bold',
} as const;

/** Escala ~1,25 a partir de 17 (corpo confortável no celular). */
export const tam = { mini: 13, peq: 15, corpo: 17, sub: 21, titulo: 27, display: 34 } as const;

export const traco = 2;
/** Sombra dura do adesivo: deslocamento sólido na cor do contorno, nunca cinza borrado. */
export const sombra = 4;
export const raio = { tile: 20, chip: 999, bloco: 16 } as const;
/** Alvo de toque mínimo (dp). */
export const alvo = 48;
export const larguraMax = 1100;
