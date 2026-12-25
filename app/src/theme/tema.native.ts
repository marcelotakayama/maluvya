import { useEffect, useState, useSyncExternalStore } from 'react';
import { Appearance, StyleSheet } from 'react-native';
import { gravarEscolha, lerEscolha } from '@/lib/aparelho';
import { nomesDasCores, paletas, type NomeDaCor, type Tema } from './paleta';

const DO_SISTEMA = { claro: 'light', escuro: 'dark' } as const;

/** null: a pessoa ainda não escolheu, e vale o tema do aparelho. */
function escolhida(): Tema | null {
  const t = lerEscolha('tema');
  return t === 'claro' || t === 'escuro' ? t : null;
}

const doAparelho = (): Tema => (Appearance.getColorScheme() === 'dark' ? 'escuro' : 'claro');

// Teclado, menus e diálogos do sistema seguem a mesma escolha.
const inicial = escolhida();
if (inicial) Appearance.setColorScheme(DO_SISTEMA[inicial]);

let atual: Tema = inicial ?? doAparelho();
let seguras = 0;
const ouvintes = new Set<() => void>();

function conferir() {
  const novo = escolhida() ?? doAparelho();
  if (novo === atual || seguras > 0) return;
  atual = novo;
  ouvintes.forEach((avisar) => avisar());
}
Appearance.addChangeListener(conferir);

/** As cores do tema de agora. Leia na hora de desenhar: guardada fora de um componente, ela não muda. */
export const cor = Object.defineProperties(
  {},
  Object.fromEntries(nomesDasCores.map((n) => [n, { enumerable: true, get: () => paletas[atual][n] }])),
) as Record<NomeDaCor, string>;

/** `StyleSheet.create` que acompanha o tema: uma folha por tema, montada no primeiro uso. */
export function criarEstilos<const S extends Parameters<typeof StyleSheet.create>[0]>(montar: () => S): Readonly<S> {
  const folhas: Partial<Record<Tema, Readonly<S>>> = {};
  return new Proxy({} as Readonly<S>, {
    get: (_, nome) => (folhas[atual] ??= StyleSheet.create(montar()))[nome as keyof S],
  });
}

export function useEscolhaDeTema(): [Tema, (t: Tema) => void] {
  const [tema, setTema] = useState(() => escolhida() ?? doAparelho());
  return [
    tema,
    (t) => {
      gravarEscolha('tema', t);
      setTema(t);
      Appearance.setColorScheme(DO_SISTEMA[t]);
      conferir();
    },
  ];
}

const assinar = (avisar: () => void) => {
  ouvintes.add(avisar);
  return () => void ouvintes.delete(avisar);
};

/** Tema que está na tela: vira a `key` da pilha de telas, que se refaz na troca. */
export const useTemaAtual = (): Tema => useSyncExternalStore(assinar, () => atual);

/** Enquanto a tela estiver aberta, o tema não troca: refazer as telas perderia uma prática no meio. */
export function useSegurarTema(): void {
  useEffect(() => {
    seguras += 1;
    return () => {
      seguras -= 1;
      conferir();
    };
  }, []);
}
