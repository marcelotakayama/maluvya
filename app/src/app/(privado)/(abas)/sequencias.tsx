import { router, useLocalSearchParams } from 'expo-router';
import Head from 'expo-router/head';
import { ScrollView, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Segmentos } from '@/components/Segmentos';
import { MinhasSequencias } from '@/components/sequencias/MinhasSequencias';
import { SequenciasProntas } from '@/components/sequencias/SequenciasProntas';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const PARTES = [
  { chave: 'minhas', rotulo: 'Minhas' },
  { chave: 'prontas', rotulo: 'Prontas' },
] as const;

/** `?ver=prontas` abre direto nas prontas. */
export default function Sequencias() {
  const insets = useSafeAreaInsets();
  const { ver } = useLocalSearchParams<{ ver?: string }>();
  const parte = ver === 'prontas' ? 'prontas' : 'minhas';
  return (
    <>
      <Head>
        <title>{parte === 'prontas' ? t('Sequências prontas · Maluvya') : t('Suas sequências · Maluvya')}</title>
      </Head>
      <ScrollView
        style={styles.tela}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.coluna, { paddingTop: insets.top + 20 }]}
      >
        <Text style={styles.titulo} accessibilityRole="header">
          {t('Sequências')}
        </Text>
        <Segmentos
          opcoes={PARTES.map((p) => ({ ...p, rotulo: t(p.rotulo) }))}
          atual={parte}
          onMudar={(p) => router.setParams({ ver: p === 'prontas' ? p : undefined })}
        />
        {parte === 'prontas' ? <SequenciasProntas /> : <MinhasSequencias />}
      </ScrollView>
    </>
  );
}

const styles = criarEstilos(() => ({
  tela: { flex: 1, backgroundColor: cor.papel },
  coluna: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 40, gap: 18 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.display, lineHeight: 42, color: cor.contorno },
}));
