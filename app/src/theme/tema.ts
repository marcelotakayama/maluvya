import { StyleSheet } from 'react-native';
import { useState } from 'react';
import { gravarEscolha, lerEscolha } from '@/lib/aparelho';
import { nomesDasCores, type NomeDaCor, type Tema } from './paleta';

/** Web: variáveis de CSS (theme/css.ts). Trocar o tema não redesenha nada. No celular: tema.native.ts. */
export const cor = Object.fromEntries(nomesDasCores.map((n) => [n, `var(--${n})`])) as Record<NomeDaCor, string>;

/** `StyleSheet.create` que acompanha o tema. */
export const criarEstilos = <const S extends Parameters<typeof StyleSheet.create>[0]>(montar: () => S): Readonly<S> =>
  StyleSheet.create(montar());

/** O que a pessoa escolheu ou, antes disso, o tema do aparelho. */
const emUso = (): Tema => {
  const t = lerEscolha('tema');
  if (t === 'claro' || t === 'escuro') return t;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
};

export function useEscolhaDeTema(): [Tema, (t: Tema) => void] {
  const [tema, setTema] = useState(emUso);
  return [
    tema,
    (t) => {
      gravarEscolha('tema', t);
      document.documentElement.dataset.tema = t;
      setTema(t);
    },
  ];
}

/** Tema que está na tela, para refazer o que não acompanha sozinho. Na web, nada precisa. */
export const useTemaAtual = (): 'claro' | 'escuro' => 'claro';

/** Enquanto a tela estiver aberta, o tema não troca. Na web não faz falta. */
export const useSegurarTema = (): void => {};
