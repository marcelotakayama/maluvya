import { semanaDe, semanasSeguidas } from '@maluvya/content';
import { Text, View } from 'react-native';
import { IconeCheck } from '@/components/Icones';
import { usePreferencias } from '@/lib/conta/usePreferencias';
import { cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** Iniciais dos dias, de segunda a domingo. */
export const letrasDosDias = (): string[] => t('S T Q Q S S D').split(' ');

export const rotuloDasSemanas = (n: number) =>
  n === 0
    ? t('Pratique uma vez nesta semana para começar a contar.')
    : n === 1
      ? t('1 semana com prática')
      : t('{n} semanas seguidas com prática', { n });

/** Os dias da semana em que a pessoa praticou e há quantas semanas ela vem praticando. */
export function Semana({ dias, hoje }: { dias: readonly string[]; hoje: string }) {
  const semana = semanaDe(dias, hoje);
  const feitos = semana.filter((d) => d.praticou).length;
  const { meta } = usePreferencias();
  return (
    <View style={styles.bloco}>
      <Text testID="semanas-seguidas" style={styles.titulo}>
        {rotuloDasSemanas(semanasSeguidas(dias, hoje))}
      </Text>
      <View
        style={styles.linha}
        accessible
        accessibilityRole="image"
        accessibilityLabel={
          feitos === 1 ? t('Nesta semana, você praticou em 1 dia') : t('Nesta semana, você praticou em {n} dias', { n: feitos })
        }
      >
        {semana.map((d, i) => (
          <View key={d.dia} style={styles.dia}>
            <Text style={[styles.letra, d.hoje && styles.letraHoje]}>{letrasDosDias()[i]}</Text>
            <View style={[styles.bola, d.praticou && styles.praticou]}>{d.praticou ? <IconeCheck /> : null}</View>
          </View>
        ))}
      </View>
      {meta ? (
        <Text testID="meta-da-semana" style={styles.meta}>
          {feitos >= meta
            ? t('Meta da semana alcançada: {n} de {meta}', { n: feitos, meta })
            : t('Meta da semana: {n} de {meta}', { n: feitos, meta })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = criarEstilos(() => ({
  meta: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.tinta2 },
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
