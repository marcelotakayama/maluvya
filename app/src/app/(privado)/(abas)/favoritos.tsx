import type { Pose } from '@maluvya/content';
import type { Favoritos as Lista } from '@maluvya/contrato';
import { router } from 'expo-router';
import Head from 'expo-router/head';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ComRecurso } from '@/components/ComRecurso';
import { Botao } from '@/components/conta/Formulario';
import { IconeCoracao } from '@/components/Icones';
import { CartaoPronta } from '@/components/sequencias/CartaoPronta';
import { TilePose } from '@/components/TilePose';
import { poseDoSlug } from '@/lib/catalogo';
import { useFavoritos } from '@/lib/favoritos/FavoritosProvider';
import { useProntas } from '@/lib/sequencias/ProntasProvider';
import { useLargura } from '@/lib/useLargura';
import { useRecarregarAoFocar } from '@/lib/useRecurso';
import { cor, fonte, larguraMax, tam, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const VAO = 16;

export default function Favoritos() {
  const insets = useSafeAreaInsets();
  const { recurso } = useFavoritos();
  useRecarregarAoFocar(recurso.recarregar);
  return (
    <>
      <Head>
        <title>{t('Favoritos · Maluvya')}</title>
      </Head>
      <ScrollView style={styles.tela} contentContainerStyle={[styles.coluna, { paddingTop: insets.top + 20 }]}>
        <Text style={styles.titulo} accessibilityRole="header">
          {t('Favoritos')}
        </Text>
        <ComRecurso recurso={recurso}>
          {(f) => (f.posturas.length + f.prontas.length === 0 ? <Vazio /> : <Marcados favoritos={f} />)}
        </ComRecurso>
      </ScrollView>
    </>
  );
}

function Marcados({ favoritos }: { favoritos: Lista }) {
  const width = useLargura();
  const colunas = width < 600 ? 2 : width < 900 ? 3 : 4;
  // Uma postura pode ter saído da biblioteca depois de marcada.
  const poses = favoritos.posturas.map(poseDoSlug).filter((p): p is Pose => !!p);
  return (
    <>
      {poses.length > 0 && (
        <View style={styles.secao} testID="favoritos-posturas">
          <Text style={styles.subtitulo} accessibilityRole="header">
            {t('Posturas')}
          </Text>
          <View style={styles.grade}>
            {poses.map((p) => (
              <View key={p.slug} style={[styles.celula, { width: `${100 / colunas}%` }]}>
                <TilePose pose={p} largura="100%" />
              </View>
            ))}
          </View>
        </View>
      )}
      {favoritos.prontas.length > 0 && <Prontas ids={favoritos.prontas} />}
    </>
  );
}

function Prontas({ ids }: { ids: string[] }) {
  const prontas = useProntas();
  return (
    <View style={[styles.secao, styles.sequencias]} testID="favoritos-prontas">
      <Text style={styles.subtitulo} accessibilityRole="header">
        {t('Sequências prontas')}
      </Text>
      <ComRecurso recurso={prontas}>
        {(d) => {
          const noAr = ids.flatMap((id) => d.prontas.find((s) => s.id === id) ?? []);
          const fora = ids.length - noAr.length;
          return (
            <>
              {noAr.map((s) => (
                <CartaoPronta key={s.id} pronta={s} />
              ))}
              {fora > 0 && (
                <Text style={styles.texto}>
                  {fora === 1
                    ? t('Uma sequência favorita saiu do ar. Se ela voltar, aparece aqui de novo.')
                    : t('{fora} sequências favoritas saíram do ar. Se voltarem, aparecem aqui de novo.', { fora })}
                </Text>
              )}
            </>
          );
        }}
      </ComRecurso>
    </View>
  );
}

function Vazio() {
  return (
    <View style={styles.vazio} testID="favoritos-vazio">
      <IconeCoracao tamanho={72} cheio />
      <Text style={styles.vazioTitulo}>{t('Guarde o que você mais usa')}</Text>
      <Text style={[styles.texto, { textAlign: 'center' }]}>
        {t('Toque no coração de uma postura ou de uma sequência pronta para encontrar aqui depois.')}
      </Text>
      <Botao rotulo={t('Ver as posturas')} onPress={() => router.navigate('/posturas')} />
      <Botao
        secundario
        rotulo={t('Ver as sequências prontas')}
        onPress={() => router.navigate({ pathname: '/sequencias', params: { ver: 'prontas' } })}
      />
    </View>
  );
}

const styles = criarEstilos(() => ({
  tela: { flex: 1, backgroundColor: cor.papel },
  coluna: { width: '100%', maxWidth: larguraMax, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 40, gap: 24 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.display, lineHeight: 42, color: cor.contorno },
  secao: { gap: 14 },
  sequencias: { width: '100%', maxWidth: 640, gap: 18 },
  subtitulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  grade: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -VAO / 2 },
  celula: { paddingHorizontal: VAO / 2, paddingBottom: VAO },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
  vazio: { alignSelf: 'center', alignItems: 'center', maxWidth: 480, gap: 14, paddingTop: 24 },
  vazioTitulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno, textAlign: 'center' },
}));
