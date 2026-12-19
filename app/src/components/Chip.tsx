import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { IconeCheck, IconeFechar } from '@/components/Icones';
import { toqueSelecao } from '@/lib/haptics';
import { alvo, cor, fonte, raio, tam, traco } from '@/theme/tokens';

interface Props {
  rotulo: string;
  onPress?: () => void;
  selecionado?: boolean;
  /** Quantas poses a opção devolveria. */
  contagem?: number;
  desativado?: boolean;
  /** Termo entendido da busca, ainda não fixado como filtro. */
  sugerido?: boolean;
  /** Chip de filtro ativo: mostra o × e fala "remover". */
  removivel?: boolean;
  icone?: ReactNode;
  testID?: string;
}

export function Chip({ rotulo, onPress, selecionado, contagem, desativado, sugerido, removivel, icone, testID }: Props) {
  const reduzir = useReducedMotion();
  const escala = useSharedValue(1);
  const animado = useAnimatedStyle(() => ({ transform: [{ scale: escala.get() }] }));

  const tocar = () => {
    if (!reduzir) escala.set(withSequence(withTiming(0.92, { duration: 70 }), withSpring(1, { duration: 300, dampingRatio: 0.5 })));
    toqueSelecao();
    onPress?.();
  };

  const rotuloA11y = removivel
    ? `Remover filtro ${rotulo}`
    : contagem !== undefined
      ? `${rotulo}, ${contagem} ${contagem === 1 ? 'postura' : 'posturas'}`
      : rotulo;

  return (
    <Pressable
      testID={testID}
      onPress={tocar}
      disabled={desativado || !onPress}
      hitSlop={(alvo - 40) / 2}
      accessibilityRole={removivel ? 'button' : 'checkbox'}
      accessibilityState={removivel ? { disabled: desativado } : { checked: !!selecionado, disabled: desativado }}
      accessibilityLabel={rotuloA11y}
    >
      <Animated.View
        style={[
          styles.chip,
          selecionado && styles.selecionado,
          sugerido && styles.sugerido,
          desativado && styles.desativado,
          animado,
        ]}
      >
        {selecionado && !removivel ? (
          <Animated.View entering={reduzir ? undefined : ZoomIn.duration(160)}>
            <IconeCheck />
          </Animated.View>
        ) : (
          icone
        )}
        <Text style={styles.rotulo}>{rotulo}</Text>
        {contagem !== undefined && (
          <View style={styles.contagem}>
            <Text style={styles.contagemTxt}>{contagem}</Text>
          </View>
        )}
        {removivel && <IconeFechar tamanho={16} />}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: raio.chip,
    borderWidth: traco,
    borderColor: cor.contorno,
    backgroundColor: cor.branco,
  },
  selecionado: { backgroundColor: cor.regata },
  sugerido: { borderStyle: 'dashed', backgroundColor: cor.papel },
  desativado: { opacity: 0.4 },
  rotulo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  contagem: { minWidth: 22, paddingHorizontal: 5, borderRadius: 11, backgroundColor: cor.papel, alignItems: 'center' },
  contagemTxt: { fontFamily: fonte.semi, fontSize: tam.mini, color: cor.contorno },
});
