import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { poseDoSlug } from '@/lib/catalogo';
import { fonteImagem } from '@/lib/imagens';
import { cor, tomDoTipo, traco } from '@/theme/tokens';

/** Quadradinho com a ilustração da postura. */
export function MiniaturaPose({ slug, tamanho }: { slug: string; tamanho: number }) {
  const img = fonteImagem(slug, 'card');
  const tom = tomDoTipo[poseDoSlug(slug)?.tipo[0] ?? 'alongamento'];
  return (
    <View style={[styles.quadro, { width: tamanho, height: tamanho, backgroundColor: tom }]}>
      {img && <Image source={img} style={styles.img} contentFit="contain" accessible={false} accessibilityLabel="" />}
    </View>
  );
}

const styles = StyleSheet.create({
  quadro: { padding: 2, borderRadius: 14, borderWidth: traco, borderColor: cor.contorno, overflow: 'hidden' },
  img: { flex: 1 },
});
