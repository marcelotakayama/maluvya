import { Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import type { Tema } from '@/theme/paleta';
import { useEscolhaDeTema } from '@/theme/tema';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const OPCOES: { tema: Tema; rotulo: string }[] = [
  { tema: 'claro', rotulo: 'Claro' },
  { tema: 'escuro', rotulo: 'Escuro' },
];

/** Vale para este aparelho. Antes da primeira escolha, vem marcado o tema que ele usa. */
export function EscolherTema() {
  const [escolha, mudar] = useEscolhaDeTema();
  return (
    <View style={styles.bloco}>
      <Text style={styles.rotulo}>{t('Aparência')}</Text>
      <View style={styles.opcoes}>
        {OPCOES.map(({ tema, rotulo }) => (
          <Chip key={tema} testID={`tema-${tema}`} rotulo={t(rotulo)} selecionado={escolha === tema} onPress={() => mudar(tema)} />
        ))}
      </View>
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  rotulo: { fontFamily: fonte.semi, fontSize: tam.corpo, color: cor.contorno },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
}));
