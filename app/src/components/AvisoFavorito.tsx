import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Aviso } from '@/components/conta/Formulario';
import { useFavoritos } from '@/lib/favoritos/FavoritosProvider';

/** Aviso passageiro, sobre qualquer tela, quando um favorito não pôde ser salvo. */
export function AvisoFavorito() {
  const { aviso } = useFavoritos();
  const { bottom } = useSafeAreaInsets();
  if (!aviso) return null;
  return (
    <View testID="aviso-favorito" style={[styles.faixa, { bottom: bottom + 80 }]}>
      <Aviso texto={aviso} />
    </View>
  );
}

const styles = StyleSheet.create({
  faixa: { position: 'absolute', left: 16, right: 16, maxWidth: 480, marginHorizontal: 'auto', pointerEvents: 'none' },
});
