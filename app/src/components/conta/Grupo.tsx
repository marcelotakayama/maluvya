import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { IconeSeguir } from '@/components/Icones';
import { cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';

/** Bloco de ajustes com um título. */
export function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={styles.grupo}>
      <Text style={styles.titulo} accessibilityRole="header">
        {titulo}
      </Text>
      <View style={styles.caixa}>{children}</View>
    </View>
  );
}

/** Linha de um grupo: o que é, como está agora e a seta. */
export function LinhaDeAjuste({
  rotulo,
  valor,
  destaque,
  ocupado,
  onPress,
  testID,
  testIDValor,
}: {
  rotulo: string;
  valor?: string;
  /** O valor é uma novidade. */
  destaque?: boolean;
  ocupado?: boolean;
  onPress: () => void;
  testID?: string;
  testIDValor?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={ocupado ? undefined : onPress}
      style={({ pressed }) => [styles.linha, pressed && { backgroundColor: cor.papel }]}
      accessibilityRole="button"
      aria-busy={Boolean(ocupado)}
    >
      <View style={styles.textos}>
        <Text style={styles.rotulo}>{rotulo}</Text>
        {valor ? (
          <Text testID={testIDValor} style={[styles.valor, destaque && styles.destaque]}>
            {valor}
          </Text>
        ) : null}
      </View>
      {ocupado ? <ActivityIndicator color={cor.contorno} /> : <IconeSeguir />}
    </Pressable>
  );
}

const styles = criarEstilos(() => ({
  grupo: { gap: 8 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  caixa: { borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.folha, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 10 },
  textos: { flex: 1, gap: 1 },
  rotulo: { fontFamily: fonte.semi, fontSize: tam.corpo, color: cor.contorno },
  valor: { fontFamily: fonte.texto, fontSize: tam.peq, color: cor.tinta2 },
  destaque: { fontFamily: fonte.negrito, color: cor.acao },
}));
