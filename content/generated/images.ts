// GERADO por scripts/src/sync-poses.ts. Não edite à mão: rode `npm run sync`.
import type { ImageRequireSource } from 'react-native';

export interface ImagensPose {
  card: ImageRequireSource;
  full: ImageRequireSource;
}

/* eslint-disable @typescript-eslint/no-require-imports */
export const imagens: Record<string, ImagensPose> = {
  'deitado-perna-para-cima': { card: require('./images/deitado-perna-para-cima-card.webp'), full: require('./images/deitado-perna-para-cima-full.webp') },
  'flexao-em-pe-joelhos-dobrados': { card: require('./images/flexao-em-pe-joelhos-dobrados-card.webp'), full: require('./images/flexao-em-pe-joelhos-dobrados-full.webp') },
  'guerreiro-i': { card: require('./images/guerreiro-i-card.webp'), full: require('./images/guerreiro-i-full.webp') },
  'meio-espacato': { card: require('./images/meio-espacato-card.webp'), full: require('./images/meio-espacato-full.webp') },
  'triangulo': { card: require('./images/triangulo-card.webp'), full: require('./images/triangulo-full.webp') },
};
