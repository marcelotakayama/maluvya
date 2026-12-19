import { DIFICULDADE_KEYS, DIFICULDADES, type Dificuldade as Nivel } from '@maluvya/content';
import { StyleSheet, Text, View } from 'react-native';
import { cor, fonte, tam } from '@/theme/tokens';

/** Bolinhas + texto: a dificuldade nunca depende só de cor ou só de forma. */
export function Dificuldade({ valor, tamanho = tam.peq }: { valor: Nivel; tamanho?: number }) {
  const n = DIFICULDADE_KEYS.indexOf(valor) + 1;
  return (
    <View style={styles.linha} accessible accessibilityLabel={`Dificuldade: ${DIFICULDADES[valor]}`}>
      <View style={styles.bolinhas}>
        {DIFICULDADE_KEYS.map((k, i) => (
          <View key={k} style={[styles.bolinha, i < n && styles.cheia]} />
        ))}
      </View>
      <Text style={[styles.rotulo, { fontSize: tamanho }]}>{DIFICULDADES[valor]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bolinhas: { flexDirection: 'row', gap: 3 },
  bolinha: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: cor.contorno },
  cheia: { backgroundColor: cor.contorno },
  rotulo: { fontFamily: fonte.semi, color: cor.contorno },
});
