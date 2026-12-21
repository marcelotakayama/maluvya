// GERADO por scripts/src/sync-poses.ts. Não edite à mão: rode `npm run sync`.
import type { ImageRequireSource } from 'react-native';

export interface ImagensPose {
  /** Cópia dentro do bundle (offline). */
  card: ImageRequireSource;
  full: ImageRequireSource;
  /** Nome do arquivo com hash, para montar a URL quando as imagens vierem de um servidor. */
  arquivo: { card: string; full: string };
}

/* eslint-disable @typescript-eslint/no-require-imports */
export const imagens: Record<string, ImagensPose> = {
  'arvore': {
    card: require('./images/arvore-card.8d8a65ea.webp'),
    full: require('./images/arvore-full.b4b5d026.webp'),
    arquivo: { card: 'arvore-card.8d8a65ea.webp', full: 'arvore-full.b4b5d026.webp' },
  },
  'cachorro-olhando-para-baixo': {
    card: require('./images/cachorro-olhando-para-baixo-card.4345066b.webp'),
    full: require('./images/cachorro-olhando-para-baixo-full.0c18521d.webp'),
    arquivo: { card: 'cachorro-olhando-para-baixo-card.4345066b.webp', full: 'cachorro-olhando-para-baixo-full.0c18521d.webp' },
  },
  'cobra': {
    card: require('./images/cobra-card.0517cd90.webp'),
    full: require('./images/cobra-full.aa82128b.webp'),
    arquivo: { card: 'cobra-card.0517cd90.webp', full: 'cobra-full.aa82128b.webp' },
  },
  'crianca': {
    card: require('./images/crianca-card.d1744dee.webp'),
    full: require('./images/crianca-full.94a7ff8b.webp'),
    arquivo: { card: 'crianca-card.d1744dee.webp', full: 'crianca-full.94a7ff8b.webp' },
  },
  'deitado-perna-para-cima': {
    card: require('./images/deitado-perna-para-cima-card.6d33b510.webp'),
    full: require('./images/deitado-perna-para-cima-full.bb3ac9aa.webp'),
    arquivo: { card: 'deitado-perna-para-cima-card.6d33b510.webp', full: 'deitado-perna-para-cima-full.bb3ac9aa.webp' },
  },
  'flexao-em-pe-joelhos-dobrados': {
    card: require('./images/flexao-em-pe-joelhos-dobrados-card.5e61705f.webp'),
    full: require('./images/flexao-em-pe-joelhos-dobrados-full.c4ca54c8.webp'),
    arquivo: { card: 'flexao-em-pe-joelhos-dobrados-card.5e61705f.webp', full: 'flexao-em-pe-joelhos-dobrados-full.c4ca54c8.webp' },
  },
  'gato-vaca': {
    card: require('./images/gato-vaca-card.71bcc67d.webp'),
    full: require('./images/gato-vaca-full.b90de2cd.webp'),
    arquivo: { card: 'gato-vaca-card.71bcc67d.webp', full: 'gato-vaca-full.b90de2cd.webp' },
  },
  'guerreiro-i': {
    card: require('./images/guerreiro-i-card.16cf95e4.webp'),
    full: require('./images/guerreiro-i-full.cfdbc10a.webp'),
    arquivo: { card: 'guerreiro-i-card.16cf95e4.webp', full: 'guerreiro-i-full.cfdbc10a.webp' },
  },
  'guerreiro-ii': {
    card: require('./images/guerreiro-ii-card.1280b7b3.webp'),
    full: require('./images/guerreiro-ii-full.28474e23.webp'),
    arquivo: { card: 'guerreiro-ii-card.1280b7b3.webp', full: 'guerreiro-ii-full.28474e23.webp' },
  },
  'meio-espacato': {
    card: require('./images/meio-espacato-card.fe789544.webp'),
    full: require('./images/meio-espacato-full.a49cad7f.webp'),
    arquivo: { card: 'meio-espacato-card.fe789544.webp', full: 'meio-espacato-full.a49cad7f.webp' },
  },
  'montanha': {
    card: require('./images/montanha-card.90bb430f.webp'),
    full: require('./images/montanha-full.60d78e44.webp'),
    arquivo: { card: 'montanha-card.90bb430f.webp', full: 'montanha-full.60d78e44.webp' },
  },
  'ponte': {
    card: require('./images/ponte-card.828cb824.webp'),
    full: require('./images/ponte-full.135162a6.webp'),
    arquivo: { card: 'ponte-card.828cb824.webp', full: 'ponte-full.135162a6.webp' },
  },
  'prancha': {
    card: require('./images/prancha-card.18ae56ab.webp'),
    full: require('./images/prancha-full.b2b93684.webp'),
    arquivo: { card: 'prancha-card.18ae56ab.webp', full: 'prancha-full.b2b93684.webp' },
  },
  'relaxamento-final': {
    card: require('./images/relaxamento-final-card.e2eb73f0.webp'),
    full: require('./images/relaxamento-final-full.a84f659b.webp'),
    arquivo: { card: 'relaxamento-final-card.e2eb73f0.webp', full: 'relaxamento-final-full.a84f659b.webp' },
  },
  'triangulo': {
    card: require('./images/triangulo-card.7b0c0a0c.webp'),
    full: require('./images/triangulo-full.0bd753f5.webp'),
    arquivo: { card: 'triangulo-card.7b0c0a0c.webp', full: 'triangulo-full.0bd753f5.webp' },
  },
};
