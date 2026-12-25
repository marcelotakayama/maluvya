import { Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { t } from '@/lib/idioma';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';

const DIAS = [1, 2, 3, 4, 5, 6, 7];

/** Quantos dias por semana a pessoa quer praticar. Tocar de novo tira a meta. */
export function MetaDaSemana({ meta, onMudar }: { meta: number | null; onMudar: (meta: number | null) => void }) {
  return (
    <View style={styles.bloco} role="group" aria-label={t('Meta da semana')}>
      <Text style={styles.titulo} accessibilityRole="header">
        {t('Meta da semana')}
      </Text>
      <Text style={styles.dica}>{t('Quantos dias por semana você quer praticar? Aparece no início, sem cobrança.')}</Text>
      <View style={styles.opcoes}>
        {DIAS.map((n) => (
          <Chip
            key={n}
            testID={`meta-${n}`}
            rotulo={n === 1 ? t('1 dia') : t('{n} dias', { n })}
            selecionado={meta === n}
            onPress={() => onMudar(meta === n ? null : n)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 12 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  dica: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2 },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
}));
