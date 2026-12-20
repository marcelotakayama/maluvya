import { imagens } from '@maluvya/content/generated/images';
import type { ImageSource } from 'expo-image';
import type { ImageRequireSource } from 'react-native';

export type Variante = 'card' | 'full';

/**
 * Endereço base das imagens servidas por HTTP (sem barra no fim). Vazio = usa a cópia do
 * bundle. Hoje fica vazio; no futuro aponta para o domínio próprio (ex.: https://img.maluvya.com.br).
 * Para testar no celular: `npm run servir-imagens` e EXPO_PUBLIC_IMAGENS_URL=http://<ip-do-pc>:8787.
 */
const BASE = (process.env.EXPO_PUBLIC_IMAGENS_URL ?? '').replace(/\/+$/, '');

/**
 * Único ponto do app que decide de onde vem a imagem de uma pose. As telas nunca usam
 * `imagens[slug]` direto, para que trocar bundle por servidor seja mudança de um arquivo.
 */
export function fonteImagem(slug: string, variante: Variante): ImageSource | ImageRequireSource | undefined {
  const img = imagens[slug];
  if (!img) return undefined;
  // O card sempre vem do bundle: a lista precisa funcionar offline desde a primeira abertura.
  if (!BASE || variante === 'card') return img[variante];
  // O nome tem hash do conteúdo, então o cache em disco do expo-image (padrão 'disk') nunca fica velho.
  return { uri: `${BASE}/${img.arquivo[variante]}` };
}

/** Cópia do bundle, usada quando a fonte remota falha (ver components/ImagemPose). */
export function reservaImagem(slug: string, variante: Variante): ImageRequireSource | undefined {
  return imagens[slug]?.[variante];
}
