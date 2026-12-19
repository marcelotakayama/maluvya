import Svg, { Circle, Path } from 'react-native-svg';
import { cor } from '@/theme/tokens';

/** Ícones próprios, no mesmo traço redondo do contorno do personagem. */
interface Props {
  tamanho?: number;
  corTraco?: string;
}

const base = (tamanho: number) => ({
  width: tamanho,
  height: tamanho,
  viewBox: '0 0 24 24',
  fill: 'none' as const,
  accessible: false,
  importantForAccessibility: 'no-hide-descendants' as const,
});

const trc = (c: string) => ({ stroke: c, strokeWidth: 2.25, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

export function IconeBusca({ tamanho = 22, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Circle cx={10.5} cy={10.5} r={6.5} {...trc(corTraco)} />
      <Path d="M15.5 15.5 20 20" {...trc(corTraco)} />
    </Svg>
  );
}

export function IconeFechar({ tamanho = 18, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="M6 6l12 12M18 6 6 18" {...trc(corTraco)} />
    </Svg>
  );
}

export function IconeVoltar({ tamanho = 24, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="M19 12H5.5M11 5.5 4.5 12l6.5 6.5" {...trc(corTraco)} />
    </Svg>
  );
}

export function IconeAbrir({ tamanho = 16, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="m6 9 6 6 6-6" {...trc(corTraco)} />
    </Svg>
  );
}

export function IconeSeguir({ tamanho = 18, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="m9 6 6 6-6 6" {...trc(corTraco)} />
    </Svg>
  );
}

export function IconeCheck({ tamanho = 16, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="m5 12.5 4.5 4.5L19 7.5" {...trc(corTraco)} />
    </Svg>
  );
}

/** Três degraus: dificuldade. */
export function IconeDificuldade({ tamanho = 18, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="M4 19v-4M12 19V10M20 19V5" {...trc(corTraco)} />
    </Svg>
  );
}

/** Alvo sobre o corpo: região. */
export function IconeRegiao({ tamanho = 18, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Circle cx={12} cy={12} r={7.5} {...trc(corTraco)} />
      <Circle cx={12} cy={12} r={2.5} {...trc(corTraco)} />
    </Svg>
  );
}

/** Onda: tipo de prática. */
export function IconeTipo({ tamanho = 18, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="M3 14c2.5-5 5.5-5 8 0s5.5 5 8 0" {...trc(corTraco)} />
    </Svg>
  );
}

/** Bonequinho: posição. */
export function IconePosicao({ tamanho = 18, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Circle cx={12} cy={5} r={2.2} {...trc(corTraco)} />
      <Path d="M12 8.5v6.5M12 15l-4 5M12 15l4 5M6 11l6-1.5 6 1.5" {...trc(corTraco)} />
    </Svg>
  );
}

/** Fibras: músculo. */
export function IconeMusculo({ tamanho = 18, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="M4 12c0-4 4-6.5 8-6.5s8 2.5 8 6.5-4 6.5-8 6.5S4 16 4 12Z" {...trc(corTraco)} />
      <Path d="M8 10.5c2.5 1 5.5 1 8 0M8 13.5c2.5 1 5.5 1 8 0" {...trc(corTraco)} />
    </Svg>
  );
}
