import { useEffect, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  scrollTo,
  useAnimatedStyle,
  useFrameCallback,
  useScrollOffset,
  useSharedValue,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { IconeAlca } from '@/components/Icones';
import { toqueAcao, toqueSelecao } from '@/lib/haptics';

/** Altura de cada linha, com o vão: fixa, para a conta de quem troca com quem ser só uma divisão. */
export const ALTURA_LINHA = 88;
/** Perto das bordas da tela, a rolagem acompanha o dedo. */
const BORDA = 130;
const PASSO_ROLAGEM = 9;

type ComChave = { chave: string };

interface Props<T extends ComChave> {
  itens: readonly T[];
  /** Rolagem da tela em que a lista está. */
  rolagem: AnimatedRef<Animated.ScrollView>;
  onMover: (chave: string, para: number) => void;
  desenhar: (item: T, indice: number, alca: ReactNode) => ReactNode;
}

type Arrasto = {
  /** Chaves na ordem mostrada agora (muda durante o arrasto, antes do React saber). */
  ordem: SharedValue<string[]>;
  ativa: SharedValue<string | null>;
  y: SharedValue<number>;
  inicio: SharedValue<number>;
  translacao: SharedValue<number>;
  rolagemInicio: SharedValue<number>;
  dedo: SharedValue<number>;
  rolado: SharedValue<number>;
};

/** Põe a linha ativa sob o dedo e abre espaço na posição em que ela cairia. */
function acompanhar(a: Arrasto) {
  'worklet';
  const chave = a.ativa.get();
  if (chave === null) return;
  const ordem = a.ordem.get();
  const max = (ordem.length - 1) * ALTURA_LINHA;
  const y = Math.min(max, Math.max(0, a.inicio.get() + a.translacao.get() + a.rolado.get() - a.rolagemInicio.get()));
  a.y.set(y);
  const de = ordem.indexOf(chave);
  const para = Math.round(y / ALTURA_LINHA);
  if (de === para) return;
  const nova = ordem.filter((c) => c !== chave);
  nova.splice(para, 0, chave);
  a.ordem.set(nova);
  scheduleOnRN(toqueSelecao);
}

/**
 * Lista que se reordena arrastando pela alça. Só a alça arrasta: o resto da linha continua
 * rolando a tela e aceitando toque. Quem não usa o gesto move pelos botões da folha do item.
 */
export function ListaArrastavel<T extends ComChave>({ itens, rolagem, onMover, desenhar }: Props<T>) {
  const { height } = useWindowDimensions();
  const rolado = useScrollOffset(rolagem);
  const ordem = useSharedValue<string[]>(itens.map((i) => i.chave));
  const ativa = useSharedValue<string | null>(null);
  const y = useSharedValue(0);
  const inicio = useSharedValue(0);
  const translacao = useSharedValue(0);
  const rolagemInicio = useSharedValue(0);
  const dedo = useSharedValue(0);
  const arrasto: Arrasto = { ordem, ativa, y, inicio, translacao, rolagemInicio, dedo, rolado };

  useEffect(() => ordem.set(itens.map((i) => i.chave)), [itens, ordem]);

  useFrameCallback(() => {
    'worklet';
    if (ativa.get() === null) return;
    const d = dedo.get();
    const sentido = d < BORDA ? -1 : d > height - BORDA ? 1 : 0;
    if (sentido === 0) return;
    // Só rola enquanto há linha para alcançar naquele lado.
    const fim = (ordem.get().length - 1) * ALTURA_LINHA;
    if ((sentido < 0 && y.get() <= 0) || (sentido > 0 && y.get() >= fim)) return;
    scrollTo(rolagem, 0, Math.max(0, rolado.get() + PASSO_ROLAGEM * sentido), false);
    acompanhar({ ordem, ativa, y, inicio, translacao, rolagemInicio, dedo, rolado });
  });

  return (
    <View style={{ height: itens.length * ALTURA_LINHA }}>
      {itens.map((item, indice) => (
        <Linha key={item.chave} chave={item.chave} indice={indice} arrasto={arrasto} onMover={onMover}>
          {(alca) => desenhar(item, indice, alca)}
        </Linha>
      ))}
    </View>
  );
}

interface LinhaProps {
  chave: string;
  indice: number;
  arrasto: Arrasto;
  onMover: (chave: string, para: number) => void;
  children: (alca: ReactNode) => ReactNode;
}

function Linha({ chave, indice, arrasto, onMover, children }: LinhaProps) {
  const { ordem, ativa, y, inicio, translacao, rolagemInicio, dedo, rolado } = arrasto;

  /** Onde o dedo encostou. `translationY` só conta depois de o gesto ativar, e um gesto rápido perderia o começo. */
  const toque = useSharedValue(0);

  const gesto = usePanGesture({
    minDistance: 1,
    onBegin: (e) => {
      'worklet';
      toque.set(e.absoluteY);
    },
    onActivate: (e) => {
      'worklet';
      const topo = Math.max(0, ordem.get().indexOf(chave)) * ALTURA_LINHA;
      inicio.set(topo);
      y.set(topo);
      translacao.set(e.absoluteY - toque.get());
      rolagemInicio.set(rolado.get());
      dedo.set(e.absoluteY);
      ativa.set(chave);
      // Num gesto rápido, o movimento inteiro pode vir já na ativação.
      acompanhar({ ordem, ativa, y, inicio, translacao, rolagemInicio, dedo, rolado });
      scheduleOnRN(toqueAcao);
    },
    onUpdate: (e) => {
      'worklet';
      translacao.set(e.absoluteY - toque.get());
      dedo.set(e.absoluteY);
      acompanhar({ ordem, ativa, y, inicio, translacao, rolagemInicio, dedo, rolado });
    },
    onFinalize: () => {
      'worklet';
      if (ativa.get() !== chave) return;
      ativa.set(null);
      scheduleOnRN(onMover, chave, ordem.get().indexOf(chave));
    },
  });

  const estilo = useAnimatedStyle(() => {
    if (ativa.get() === chave) return { transform: [{ translateY: y.get() }, { scale: 1.02 }], zIndex: 10 };
    // Linha recém-adicionada ainda não está em `ordem`: usa a posição do React.
    const pos = ordem.get().indexOf(chave);
    return { transform: [{ translateY: withTiming((pos < 0 ? indice : pos) * ALTURA_LINHA, { duration: 160 }) }, { scale: 1 }], zIndex: 0 };
  });

  return (
    <Animated.View style={[styles.linha, estilo]}>
      {children(
        <GestureDetector gesture={gesto}>
          <View testID={`alca-${indice}`} style={styles.alca} importantForAccessibility="no-hide-descendants" aria-hidden>
            <IconeAlca />
          </View>
        </GestureDetector>,
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  linha: { position: 'absolute', top: 0, left: 0, right: 0, height: ALTURA_LINHA },
  alca: { width: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', cursor: 'grab' as never },
});
