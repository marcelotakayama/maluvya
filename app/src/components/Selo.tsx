import { StyleSheet, Text, View } from 'react-native';
import { cor, fonte, raio, tam, traco } from '@/theme/tokens';

/** Etiqueta pequena de situação. */
export function Selo({ rotulo, fundo = cor.branco, testID }: { rotulo: string; fundo?: string; testID?: string }) {
  return (
    <View style={[styles.selo, { backgroundColor: fundo }]}>
      <Text testID={testID} style={styles.txt}>
        {rotulo}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  selo: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: raio.chip,
    borderWidth: traco,
    borderColor: cor.contorno,
  },
  txt: { fontFamily: fonte.semi, fontSize: tam.mini, color: cor.contorno },
});
