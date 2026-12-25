/**
 * "O adesivo no caderno". As cores saem do próprio personagem: o contorno dele vira o traço da
 * interface; regata, calça e pele viram os acentos. No escuro, o caderno é de papel preto: as mesmas
 * cores, mais fundas, sempre com texto claro por cima.
 */
const claro = {
  /** Texto e ícones. */
  contorno: '#2A1A22',
  /** Traço em volta das coisas. */
  borda: '#2A1A22',
  /** Sombra dura dos adesivos. */
  sombra: '#2A1A22',
  /** Texto secundário: 7,9:1 sobre o papel. */
  tinta2: '#5E4752',
  papel: '#F2F4FA',
  /** Cartões, campos e barras: o que fica por cima do papel. */
  folha: '#FFFFFF',
  /** Texto sobre `acao` e sobre `contorno`. */
  inverso: '#FFFFFF',
  regata: '#2ECDB5',
  /** Botão principal, link e aba ativa. */
  acao: '#3F55A8',
  pele: '#FAD9C0',
  bochecha: '#F4A8A0',
  /** Texto e borda de erro: 6,5:1 sobre a folha. */
  erro: '#B3261E',
  fundoErro: '#FBE1DE',
  /** Fundos de selo, sempre com `contorno` por cima. */
  azulClaro: '#D6DCF3',
  lilas: '#E7DFF6',
  agua: '#C9F1E9',
  pessego: '#FCE3D1',
  /** Atrás das folhas e diálogos. */
  veu: 'rgba(42,26,34,0.45)',
};

export type NomeDaCor = keyof typeof claro;
export type Tema = 'claro' | 'escuro';

export const paletas: Record<Tema, Record<NomeDaCor, string>> = {
  claro,
  escuro: {
    contorno: '#F6EDF0',
    borda: '#8F7A86',
    sombra: '#0A0608',
    tinta2: '#CFBDC6',
    papel: '#1B1418',
    folha: '#2A2026',
    inverso: '#1B1418',
    regata: '#17695D',
    acao: '#AAB8F5',
    pele: '#5A3F30',
    bochecha: '#8C4640',
    erro: '#FFB4AB',
    fundoErro: '#5C1F1B',
    azulClaro: '#343D63',
    lilas: '#443A5C',
    agua: '#1F4C44',
    pessego: '#5A4232',
    veu: 'rgba(0,0,0,0.6)',
  },
};

export const nomesDasCores = Object.keys(claro) as NomeDaCor[];
