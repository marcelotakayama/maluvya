import { Pressable, Text, View } from 'react-native';
import { toqueSelecao } from '@/lib/haptics';
import { alvo, cor, criarEstilos, fonte, tam, traco } from '@/theme/tokens';

/** Troca entre as partes de uma mesma tela. */
export function Segmentos<K extends string>({
  opcoes,
  atual,
  onMudar,
}: {
  opcoes: readonly { chave: K; rotulo: string }[];
  atual: K;
  onMudar: (chave: K) => void;
}) {
  return (
    <View style={styles.trilho} accessibilityRole="tablist">
      {opcoes.map(({ chave, rotulo }) => (
        <Pressable
          key={chave}
          testID={`ver-${chave}`}
          onPress={() => {
            toqueSelecao();
            onMudar(chave);
          }}
          style={[styles.parte, atual === chave && styles.ativa]}
          accessibilityRole="tab"
          aria-selected={atual === chave}
        >
          <Text style={styles.txt}>{rotulo}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = criarEstilos(() => ({
  trilho: { flexDirection: 'row', padding: 4, borderRadius: 999, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.folha },
  parte: { flex: 1, minHeight: alvo - 4, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  ativa: { backgroundColor: cor.regata },
  txt: { fontFamily: fonte.semi, fontSize: tam.corpo, color: cor.contorno },
}));
