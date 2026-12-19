import { ROTULOS, type Faceta, type Filtros } from '@maluvya/content';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip } from '@/components/Chip';
import {
  IconeDificuldade,
  IconeFechar,
  IconeMusculo,
  IconePosicao,
  IconeRegiao,
  IconeTipo,
} from '@/components/Icones';
import { alvo, cor, fonte, larguraMax, tam, traco } from '@/theme/tokens';

export const TITULO_FACETA: Record<Faceta, string> = {
  dificuldade: 'Dificuldade',
  regiao: 'Região',
  tipo: 'Tipo',
  posicao: 'Posição',
  musculo: 'Músculos',
};

export const ICONE_FACETA: Record<Faceta, (corTraco?: string) => ReactNode> = {
  dificuldade: (c) => <IconeDificuldade corTraco={c} />,
  regiao: (c) => <IconeRegiao corTraco={c} />,
  tipo: (c) => <IconeTipo corTraco={c} />,
  posicao: (c) => <IconePosicao corTraco={c} />,
  musculo: (c) => <IconeMusculo corTraco={c} />,
};

interface Props {
  faceta: Faceta | null;
  filtros: Filtros;
  contagem: Map<string, number>;
  total: number;
  onAlternar: (faceta: Faceta, valor: string) => void;
  onFechar: () => void;
}

/** Folha de opções de uma faceta. Cada toque já filtra a lista; o botão só fecha. */
export function FiltroSheet({ faceta, filtros, contagem, total, onAlternar, onFechar }: Props) {
  const insets = useSafeAreaInsets();
  if (!faceta) return null;

  const selecionados: readonly string[] = filtros[faceta];
  const opcoes = Object.entries(ROTULOS[faceta] as Record<string, string>)
    .map(([valor, rotulo]) => ({ valor, rotulo, n: contagem.get(valor) ?? 0, sel: selecionados.includes(valor) }))
    // Disponíveis primeiro, na ordem do vocabulário; as que zerariam a lista vão para o fim.
    .sort((a, b) => Number(b.sel || b.n > 0) - Number(a.sel || a.n > 0));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onFechar} statusBarTranslucent>
      <Pressable style={styles.fundo} onPress={onFechar} accessibilityLabel="Fechar filtros" accessibilityRole="button" />
      <Animated.View
        entering={SlideInDown.duration(260)}
        style={[styles.folha, { paddingBottom: insets.bottom + 16 }]}
        accessibilityViewIsModal
      >
        <View style={styles.topo}>
          <View style={styles.titulo}>
            {ICONE_FACETA[faceta]()}
            <Text style={styles.tituloTxt} accessibilityRole="header">
              {TITULO_FACETA[faceta]}
            </Text>
          </View>
          <Pressable onPress={onFechar} style={styles.fechar} accessibilityRole="button" accessibilityLabel="Fechar">
            <IconeFechar tamanho={22} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.opcoes}>
          {opcoes.map((o) => (
            <Chip
              key={o.valor}
              testID={`opcao-${faceta}-${o.valor}`}
              rotulo={o.rotulo}
              contagem={o.n}
              selecionado={o.sel}
              desativado={!o.sel && o.n === 0}
              onPress={() => onAlternar(faceta, o.valor)}
            />
          ))}
        </ScrollView>
        <Pressable testID="ver-resultados" onPress={onFechar} style={styles.botao} accessibilityRole="button">
          <Text style={styles.botaoTxt}>
            {total === 0 ? 'Nenhuma postura' : `Ver ${total} ${total === 1 ? 'postura' : 'posturas'}`}
          </Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(42, 26, 34, 0.45)' },
  folha: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 640,
    maxHeight: '80%',
    backgroundColor: cor.papel,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: traco,
    borderBottomWidth: 0,
    borderColor: cor.contorno,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tituloTxt: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  fechar: { width: alvo, height: alvo, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingVertical: 8 },
  botao: {
    marginTop: 12,
    minHeight: 52,
    borderRadius: 999,
    backgroundColor: cor.calca,
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: larguraMax,
  },
  botaoTxt: { fontFamily: fonte.negrito, fontSize: tam.corpo, color: cor.branco },
});
