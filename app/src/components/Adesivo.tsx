import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityRole, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { cor, sombra, traco, criarEstilos } from '@/theme/tokens';

interface Props {
  children: ReactNode;
  raio: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: AccessibilityRole;
  /** Estilo do contêiner externo (largura, margens). */
  style?: StyleProp<ViewStyle>;
  /** Estilo da face do adesivo (fundo, padding). */
  face?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Adesivo colado no caderno: face com o contorno do personagem e uma sombra
 * dura deslocada. Ao tocar, a face afunda até a sombra, como quem aperta o
 * adesivo contra a página. Sem toque (onPress ausente), é só a moldura.
 */
export function Adesivo({ children, raio, onPress, style, face, testID, ...a11y }: Props) {
  const reduzir = useReducedMotion();
  const afundado = useSharedValue(0);
  const animado = useAnimatedStyle(() => {
    const d = afundado.get() * (sombra - 1);
    return { transform: [{ translateX: d }, { translateY: d }] };
  });

  const conteudo = (
    <>
      <View style={[StyleSheet.absoluteFill, styles.sombra, { borderRadius: raio }]} />
      <Animated.View style={[styles.face, { borderRadius: raio }, face, animado]}>{children}</Animated.View>
    </>
  );

  if (!onPress) return <View style={[styles.externo, style]}>{conteudo}</View>;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onPressIn={() => afundado.set(reduzir ? 1 : withTiming(1, { duration: 80 }))}
      onPressOut={() => afundado.set(reduzir ? 0 : withSpring(0, { duration: 350, dampingRatio: 0.55 }))}
      accessibilityRole={a11y.accessibilityRole ?? 'button'}
      accessibilityLabel={a11y.accessibilityLabel}
      accessibilityHint={a11y.accessibilityHint}
      style={[styles.externo, style]}
    >
      {conteudo}
    </Pressable>
  );
}

const styles = criarEstilos(() => ({
  externo: { paddingRight: sombra, paddingBottom: sombra },
  sombra: { top: sombra, left: sombra, backgroundColor: cor.sombra },
  face: { borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.folha, overflow: 'hidden' },
}));
