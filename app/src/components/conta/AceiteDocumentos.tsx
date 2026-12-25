import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Caixa, Link } from '@/components/conta/Formulario';
import { t } from '@/lib/idioma';

/** Caixa de aceite com os dois documentos ao lado, para ler antes de marcar. */
export function AceiteDocumentos({ marcada, onAlternar, erro }: { marcada: boolean; onAlternar: () => void; erro?: string }) {
  return (
    <View style={styles.bloco}>
      <Caixa testID="aceite" marcada={marcada} onAlternar={onAlternar} erro={erro}>
        {t('Li e aceito os Termos de Uso e a Política de Privacidade.')}
      </Caixa>
      <View style={styles.links}>
        <Link testID="ler-termos" rotulo={t('Ler os Termos')} onPress={() => router.push('/termos')} />
        <Link testID="ler-privacidade" rotulo={t('Ler a Política')} onPress={() => router.push('/privacidade')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { gap: 4 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, marginLeft: 40 },
});
