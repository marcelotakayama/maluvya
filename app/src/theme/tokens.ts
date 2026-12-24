import type { Tipo } from '@maluvya/content';

/**
 * "O adesivo no caderno". As cores saem do próprio personagem: o contorno
 * dele vira o traço da interface; regata, calça e pele viram os acentos.
 */
export const cor = {
  contorno: '#2A1A22',
  cabelo: '#4A2A3A',
  /** Texto secundário: 7,9:1 sobre o papel. */
  tinta2: '#5E4752',
  papel: '#F2F4FA',
  branco: '#FFFFFF',
  regata: '#2ECDB5',
  calca: '#3F55A8',
  pele: '#FAD9C0',
  bochecha: '#F4A8A0',
  /** Texto e borda de erro: 6,5:1 sobre o branco. */
  erro: '#B3261E',
  fundoErro: '#FBE1DE',
  /** Fundos claros, sempre com texto escuro. */
  azulClaro: '#D6DCF3',
  lilas: '#E7DFF6',
} as const;

/** Fundo do tile conforme o primeiro tipo da pose. Sempre com texto escuro. */
export const tomDoTipo: Record<Tipo, string> = {
  alongamento: '#C9F1E9',
  forca: cor.azulClaro,
  mobilidade: '#FCE3D1',
  equilibrio: cor.lilas,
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
