import { StyleSheet } from 'react-native';
import { useState } from 'react';
import { gravarEscolha, lerEscolha } from '@/lib/aparelho';
import { nomesDasCores, type NomeDaCor } from './paleta';

export type EscolhaDeTema = 'sistema' | 'claro' | 'escuro';

/** Web: variáveis de CSS (theme/css.ts). Trocar o tema não redesenha nada. No celular: tema.native.ts. */
export const cor = Object.fromEntries(nomesDasCores.map((n) => [n, `var(--${n})`])) as Record<NomeDaCor, string>;

/** `StyleSheet.create` que acompanha o tema. */
export const criarEstilos = <const S extends Parameters<typeof StyleSheet.create>[0]>(montar: () => S): Readonly<S> =>
  StyleSheet.create(montar());

const escolhida = (): EscolhaDeTema => {
  const t = lerEscolha('tema');
  return t === 'claro' || t === 'escuro' ? t : 'sistema';
};

export function useEscolhaDeTema(): [EscolhaDeTema, (t: EscolhaDeTema) => void] {
  const [escolha, setEscolha] = useState(escolhida);
  return [
    escolha,
    (t) => {
      gravarEscolha('tema', t);
      if (t === 'sistema') delete document.documentElement.dataset.tema;
      else document.documentElement.dataset.tema = t;
      setEscolha(t);
    },
  ];
}

/** Tema que está na tela, para refazer o que não acompanha sozinho. Na web, nada precisa. */
export const useTemaAtual = (): 'claro' | 'escuro' => 'claro';

/** Enquanto a tela estiver aberta, o tema não troca. Na web não faz falta. */
export const useSegurarTema = (): void => {};
