import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { useImperativeHandle, useRef, type ComponentRef } from 'react';
import { PixelRatio, Platform, StyleSheet, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { t } from '@/lib/idioma';
import { reservaImagem } from '@/lib/imagens';
import { ARROBA } from '@/lib/redes';
import { paletas } from '@/theme/paleta';
import { fonte } from '@/theme/tokens';
import type { PropsDoCartao } from './tipos';

const cor = paletas.claro;
/** O tamanho da foto vem em pontos no iOS e em pixels no Android. */
const escala = Platform.OS === 'ios' ? PixelRatio.get() : 1;

/** Celular: a prévia é uma vista comum, fotografada na hora de compartilhar. Sempre nas cores claras. */
export function CartaoDaPratica({ ref, slug, chamada, titulo, linhas }: PropsDoCartao) {
  const vista = useRef<ComponentRef<typeof View>>(null);
  useImperativeHandle(ref, () => ({
    async compartilhar() {
      try {
        const uri = await captureRef(vista, { format: 'png', width: 1080 / escala, height: 1350 / escala, fileName: 'maluvya' });
        await Sharing.shareAsync(uri.startsWith('file://') ? uri : `file://${uri}`, { mimeType: 'image/png', dialogTitle: 'Maluvya' });
        return null;
      } catch {
        return t('Não foi possível criar a imagem. Tente de novo.');
      }
    },
  }));
  return (
    <View ref={vista} collapsable={false} style={styles.fundo} testID="cartao-da-pratica">
      <View style={styles.cartao}>
        <Text style={styles.chamada}>{chamada}</Text>
        <Image source={reservaImagem(slug, 'full')} style={styles.img} contentFit="contain" accessible={false} accessibilityLabel="" />
        <Text style={styles.titulo} numberOfLines={2} adjustsFontSizeToFit>
          {titulo}
        </Text>
        {linhas.map((l) => (
          <Text key={l} style={styles.linha}>
            {l}
          </Text>
        ))}
        <Text style={styles.marca}>{`Maluvya · ${ARROBA}`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fundo: { width: 288, height: 360, alignSelf: 'center', padding: 16, backgroundColor: cor.agua },
  cartao: {
    flex: 1,
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: cor.borda,
    backgroundColor: cor.papel,
    boxShadow: `4px 4px 0 ${cor.sombra}`,
  },
  chamada: { fontFamily: fonte.negrito, fontSize: 13, color: cor.acao },
  img: { flex: 1, width: '100%', marginVertical: 6 },
  titulo: { fontFamily: fonte.nome, fontSize: 19, lineHeight: 23, color: cor.contorno, textAlign: 'center' },
  linha: { fontFamily: fonte.texto, fontSize: 12, lineHeight: 17, color: cor.contorno },
  marca: { marginTop: 8, fontFamily: fonte.negrito, fontSize: 11, color: cor.contorno },
});
