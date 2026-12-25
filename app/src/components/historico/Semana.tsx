import { semanaDe, semanasSeguidas } from '@maluvya/content';
import { Text, View } from 'react-native';
import { IconeCheck } from '@/components/Icones';
import { cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';

const LETRAS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

export const rotuloDasSemanas = (n: number) =>
  n === 0 ? 'Pratique uma vez nesta semana para começar a contar.' : n === 1 ? '1 semana com prática' : `${n} semanas seguidas com prática`;

/** Os dias da semana em que a pessoa praticou e há quantas semanas ela vem praticando. */
export function Semana({ dias, hoje }: { dias: readonly string[]; hoje: string }) {
  const semana = semanaDe(dias, hoje);
  const feitos = semana.filter((d) => d.praticou).length;
  return (
    <View style={styles.bloco}>
      <Text testID="semanas-seguidas" style={styles.titulo}>
        {rotuloDasSemanas(semanasSeguidas(dias, hoje))}
      </Text>
      <View
        style={styles.linha}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Nesta semana, você praticou em ${feitos} ${feitos === 1 ? 'dia' : 'dias'}`}
      >
        {semana.map((d, i) => (
          <View key={d.dia} style={styles.dia}>
            <Text style={[styles.letra, d.hoje && styles.letraHoje]}>{LETRAS[i]}</Text>
            <View style={[styles.bola, d.praticou && styles.praticou]}>{d.praticou ? <IconeCheck /> : null}</View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 12 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, lineHeight: 28, color: cor.contorno },
  linha: { flexDirection: 'row', justifyContent: 'space-between', maxWidth: 420 },
  dia: { alignItems: 'center', gap: 4 },
  letra: { fontFamily: fonte.semi, fontSize: tam.mini, color: cor.tinta2 },
  letraHoje: { color: cor.contorno, textDecorationLine: 'underline' },
  bola: {
    width: 32,
    height: 32,
    borderRadius: raio.chip,
    borderWidth: traco,
    borderColor: cor.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  praticou: { backgroundColor: cor.regata },
}));
