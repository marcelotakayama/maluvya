import { cor, raio, sombra, traco } from '@/theme/tokens';

/** Cartão do painel: borda e sombra dura, como os adesivos. */
export const cartao = () =>
  ({
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
    boxShadow: `${sombra}px ${sombra}px 0 ${cor.sombra}`,
  }) as const;
