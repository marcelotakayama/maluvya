import { ETIQUETA_DO_IDIOMA, idiomaDoCaminho, preencher, type Idioma, type Valores } from '@maluvya/content';
import { usePathname } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { gravarEscolha, lerEscolha } from '@/lib/aparelho';
import { DICIONARIO } from './dicionario';
import { idiomaDoAparelho } from './doAparelho';
import { idiomaDaPagina, type Fontes } from './qual';

/**
 * Idioma do app. Os textos ficam no código em português: `t('Texto')`, com `{campos}` preenchidos pelo
 * segundo argumento. A tradução está em `en.ts` e `es.ts` (um teste confere que nada falta).
 *
 * `t` lê o idioma na hora de desenhar. Texto guardado fora de um componente fica em português: guarde
 * o original e traduza ao mostrar. Trocar o idioma refaz as telas (a `key` da pilha, no _layout.tsx).
 */
const web = Platform.OS === 'web';
const fontes: Fontes = { escolha: lerEscolha('idioma'), daConta: null, daVisita: null };
let atual: Idioma = web ? 'pt' : idiomaDaPagina('', fontes, idiomaDoAparelho);
let prefixo = '';
let versao = 0;
const ouvintes = new Set<() => void>();

function mudar(novas: Partial<Fontes>) {
  Object.assign(fontes, novas);
  versao += 1;
  ouvintes.forEach((avisar) => avisar());
}
const assinar = (avisar: () => void) => {
  ouvintes.add(avisar);
  return () => void ouvintes.delete(avisar);
};

function fixar(idioma: Idioma, caminho: string): Idioma {
  atual = idioma;
  const doCaminho = web && idiomaDoCaminho(caminho);
  prefixo = doCaminho ? `/${doCaminho}` : '';
  return idioma;
}

/**
 * Só a raiz chama: decide o idioma da página antes de desenhar as telas. Na web, o primeiro desenho é
 * o do HTML estático (português, ou o idioma do endereço); o da pessoa entra logo depois.
 */
export function useIdiomaDaPagina(): Idioma {
  const caminho = usePathname();
  const pronto = useSyncExternalStore(
    assinar,
    () => versao,
    () => null,
  );
  const idioma = fixar(pronto === null ? (idiomaDoCaminho(caminho) ?? 'pt') : idiomaDaPagina(caminho, fontes, idiomaDoAparelho), caminho);
  useEffect(() => {
    if (!web) return;
    document.documentElement.lang = ETIQUETA_DO_IDIOMA[idioma];
    // O idioma da visita continua nas outras páginas.
    if (idioma !== 'pt') fontes.daVisita = idioma;
  }, [idioma]);
  return idioma;
}

/** Idioma da conta, usado enquanto a pessoa não escolhe outro neste aparelho. */
export function usarIdiomaDaConta(idioma: Idioma | null): void {
  if (fontes.daConta !== idioma) mudar({ daConta: idioma });
}

export function escolherIdioma(idioma: Idioma): void {
  gravarEscolha('idioma', idioma);
  mudar({ escolha: idioma, daVisita: idioma });
}

export const idiomaAtual = (): Idioma => atual;
/** Para `toLocaleString` e afins. */
export const localeDaTela = (): string => ETIQUETA_DO_IDIOMA[atual];

/** Para o que é montado fora das telas (cabeçalho do HTML): o idioma vem de quem chama. */
export const traduzirPara = (idioma: Idioma, texto: string, valores?: Valores): string =>
  preencher(idioma === 'pt' ? texto : (DICIONARIO[idioma][texto] ?? texto), valores);

export const t = (texto: string, valores?: Valores): string => traduzirPara(atual, texto, valores);

/** Endereço das páginas abertas no idioma da página: dentro de `/en`, os links seguem em `/en`. */
export const noIdioma = (caminho: string): string => prefixo + caminho;
