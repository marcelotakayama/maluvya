import { ajustarTempo, formatarDuracao } from '@maluvya/content';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Botao } from '@/components/conta/Formulario';
import { Chip } from '@/components/Chip';
import { IconeMais, IconeMenos } from '@/components/Icones';
import { toqueSelecao } from '@/lib/haptics';
import { cor, fonte, tam, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

interface Props {
  titulo: string;
  apoio?: string;
  tempo: number | null;
  /** Como dizer que não há tempo ("Sem tempo", "Sem descanso"). */
  rotuloVazio: string;
  opcoes: readonly number[];
  onMudar: (tempo: number | null) => void;
  onFechar: () => void;
  children?: ReactNode;
}

/** Folha para escolher um tempo: atalhos num toque e ajuste fino em − e +. Cada toque já vale. */
export function FolhaTempo({ titulo, apoio, tempo, rotuloVazio, opcoes, onMudar, onFechar, children }: Props) {
  const insets = useSafeAreaInsets();
  const ajustar = (sentido: 1 | -1) => {
    toqueSelecao();
    onMudar(ajustarTempo(tempo, sentido));
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onFechar} statusBarTranslucent>
      <Pressable style={styles.fundo} onPress={onFechar} accessibilityRole="button" accessibilityLabel={t('Fechar')} />
      <Animated.View
        entering={SlideInDown.duration(240)}
        style={[styles.folha, { paddingBottom: insets.bottom + 20 }]}
        accessibilityViewIsModal
      >
        <ScrollView contentContainerStyle={styles.conteudo}>
          <Text style={styles.titulo} accessibilityRole="header">
            {titulo}
          </Text>
          {apoio ? <Text style={styles.apoio}>{apoio}</Text> : null}
          <View style={styles.ajuste}>
            <Pressable
              testID="tempo-menos"
              onPress={() => ajustar(-1)}
              disabled={tempo === null}
              style={[styles.redondo, tempo === null && styles.apagado]}
              accessibilityRole="button"
              accessibilityLabel={t('Diminuir o tempo')}
            >
              <IconeMenos />
            </Pressable>
            <Text testID="tempo-valor" style={styles.valor} accessibilityLiveRegion="polite">
              {tempo === null ? rotuloVazio : formatarDuracao(tempo)}
            </Text>
            <Pressable
              testID="tempo-mais"
              onPress={() => ajustar(1)}
              style={styles.redondo}
              accessibilityRole="button"
              accessibilityLabel={t('Aumentar o tempo')}
            >
              <IconeMais />
            </Pressable>
          </View>
          <View style={styles.opcoes}>
            <Chip testID="tempo-vazio" rotulo={rotuloVazio} selecionado={tempo === null} onPress={() => onMudar(null)} />
            {opcoes.map((o) => (
              <Chip key={o} testID={`tempo-${o}`} rotulo={formatarDuracao(o)} selecionado={tempo === o} onPress={() => onMudar(o)} />
            ))}
          </View>
          {children}
          <Botao testID="tempo-pronto" rotulo={t('Pronto')} onPress={onFechar} />
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = criarEstilos(() => ({
  fundo: { ...StyleSheet.absoluteFill, backgroundColor: cor.veu },
  folha: {
    marginTop: 'auto',
    width: '100%',
    maxWidth: 560,
    maxHeight: '88%',
    alignSelf: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: traco,
    borderBottomWidth: 0,
    borderColor: cor.borda,
    backgroundColor: cor.papel,
  },
  conteudo: { padding: 22, gap: 16 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno, textAlign: 'center' },
  apoio: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2, textAlign: 'center', marginTop: -8 },
  ajuste: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  redondo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
    alignItems: 'center',
    justifyContent: 'center',
  },
  apagado: { opacity: 0.35 },
  valor: { flex: 1, fontFamily: fonte.nome, fontSize: tam.titulo, color: cor.contorno, textAlign: 'center' },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
}));
