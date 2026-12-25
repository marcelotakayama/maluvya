import type { TipoFavorito } from '@maluvya/contrato';
import { usePathname } from 'expo-router';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { IconeCoracao } from '@/components/Icones';
import { useComConta } from '@/lib/conta/useComConta';
import { useFavoritos } from '@/lib/favoritos/FavoritosProvider';
import { toqueSelecao } from '@/lib/haptics';
import { cor, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const LADO = 44;

/** Coração que marca e desmarca. Num cartão que já é botão, entra como irmão dele, nunca dentro. */
export function BotaoFavorito({ tipo, id, nome, style }: { tipo: TipoFavorito; id: string; nome: string; style?: StyleProp<ViewStyle> }) {
  const { favorito, mudar } = useFavoritos();
  const comConta = useComConta();
  const caminho = usePathname();
  const marcado = favorito(tipo, id);
  return (
    <Pressable
      testID={`favorito-${id}`}
      onPress={() => {
        toqueSelecao();
        comConta(caminho, () => mudar({ tipo, id, favorito: !marcado }));
      }}
      hitSlop={4}
      style={({ pressed }) => [styles.botao, pressed && { opacity: 0.8 }, style]}
      accessibilityRole="button"
      accessibilityLabel={marcado ? t('Tirar {nome} dos favoritos', { nome }) : t('Favoritar {nome}', { nome })}
    >
      <IconeCoracao cheio={marcado} />
    </Pressable>
  );
}

const styles = criarEstilos(() => ({
  botao: {
    width: LADO,
    height: LADO,
    borderRadius: LADO / 2,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
