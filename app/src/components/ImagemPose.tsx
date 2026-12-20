import { Image, type ImageProps } from 'expo-image';
import { useState } from 'react';
import { fonteImagem, reservaImagem, type Variante } from '@/lib/imagens';

interface Props extends Omit<ImageProps, 'source'> {
  slug: string;
  variante: Variante;
}

/**
 * Imagem de uma pose com reserva offline: se a fonte remota falhar (sem internet, servidor
 * fora do ar), troca para a cópia do bundle. Sem EXPO_PUBLIC_IMAGENS_URL a fonte já é o bundle.
 * Use com `key={slug}` quando a mesma tela troca de pose, para zerar o estado de erro.
 */
export function ImagemPose({ slug, variante, ...props }: Props) {
  const [falhou, setFalhou] = useState(false);
  const fonte = falhou ? reservaImagem(slug, variante) : fonteImagem(slug, variante);
  if (!fonte) return null;
  return <Image {...props} source={fonte} onError={falhou ? undefined : () => setFalhou(true)} />;
}
