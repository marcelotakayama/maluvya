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

/** Lista em ordem: sequência. */
export function IconeSequencia({ tamanho = 22, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Circle cx={5.5} cy={6.5} r={2} {...trc(corTraco)} />
      <Circle cx={5.5} cy={17.5} r={2} {...trc(corTraco)} />
      <Path d="M5.5 10.5v3M11.5 6.5H20M11.5 17.5H20M11.5 12H17" {...trc(corTraco)} />
    </Svg>
  );
}

/** Alça de arrastar. */
export function IconeAlca({ tamanho = 24, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="M5 9h14M5 15h14" {...trc(corTraco)} />
    </Svg>
  );
}

export function IconeTempo({ tamanho = 18, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Circle cx={12} cy={13} r={7.5} {...trc(corTraco)} />
      <Path d="M12 9v4.5l2.5 1.5M9.5 2.5h5" {...trc(corTraco)} />
    </Svg>
  );
}

export function IconeMais({ tamanho = 22, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="M12 5v14M5 12h14" {...trc(corTraco)} />
    </Svg>
  );
}

export function IconeMenos({ tamanho = 22, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="M5 12h14" {...trc(corTraco)} />
    </Svg>
  );
}

export function IconeTocar({ tamanho = 24, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="M8 5.5v13l10.5-6.5Z" fill={corTraco} {...trc(corTraco)} />
    </Svg>
  );
}

export function IconePausar({ tamanho = 24, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="M8.5 6v12M15.5 6v12" {...trc(corTraco)} strokeWidth={4} />
    </Svg>
  );
}

/** Estrela: sequências prontas. */
export function IconePronta({ tamanho = 22, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8Z" {...trc(corTraco)} />
    </Svg>
  );
}

/** Coração: favoritos. */
export function IconeCoracao({ tamanho = 24, corTraco = cor.contorno, cheio }: Props & { cheio?: boolean }) {
  return (
    <Svg {...base(tamanho)}>
      <Path
        d="M12 20S4 15.3 4 9.6A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 8 2.2C20 15.3 12 20 12 20Z"
        {...trc(corTraco)}
        fill={cheio ? cor.bochecha : 'none'}
      />
    </Svg>
  );
}

/** Alto-falante: sons da prática. */
export function IconeSom({ tamanho = 24, corTraco = cor.contorno, ligado }: Props & { ligado: boolean }) {
  return (
    <Svg {...base(tamanho)}>
      <Path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4Z" {...trc(corTraco)} />
      <Path d={ligado ? 'M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10' : 'm16 9.5 5 5M21 9.5l-5 5'} {...trc(corTraco)} />
    </Svg>
  );
}

export function IconeAnexo({ tamanho = 20, corTraco = cor.contorno }: Props) {
  return (
    <Svg {...base(tamanho)}>
      <Path
        d="m19.5 11.5-7.4 7.4a4.6 4.6 0 0 1-6.5-6.5l7.7-7.7a3 3 0 0 1 4.3 4.3l-7.6 7.6a1.5 1.5 0 0 1-2.1-2.1l6.8-6.8"
        {...trc(corTraco)}
      />
    </Svg>
  );
}
