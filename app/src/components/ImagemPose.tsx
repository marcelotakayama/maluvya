import { Image, type ImageProps } from 'expo-image';
import { useState } from 'react';
import { Platform } from 'react-native';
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
  // Na web, o expo-image já põe a descrição no <img>; o papel na moldura criaria uma segunda imagem, sem nome.
  const papel = Platform.OS === 'web' ? undefined : 'image';
  return <Image accessibilityRole={papel} {...props} source={fonte} onError={falhou ? undefined : () => setFalhou(true)} />;
}
