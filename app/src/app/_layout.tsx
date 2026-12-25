import { YoungSerif_400Regular } from '@expo-google-fonts/young-serif';
import {
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_400Regular_Italic,
  AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_700Bold,
} from '@expo-google-fonts/atkinson-hyperlegible-next';
import { useFonts } from 'expo-font';
import { router, Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ContaProvider } from '@/lib/conta/ContaProvider';
import { useTemaAtual } from '@/theme/tema';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';
import { t, useIdiomaDaPagina } from '@/lib/idioma';

SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Fontes carregadas em runtime com useFonts: funciona no Expo Go e na web.
 * Num build nativo o plugin expo-font (app.json) também as embute.
 */
export default function RootLayout() {
  const [carregadas, erro] = useFonts({
    YoungSerif_400Regular,
    AtkinsonHyperlegibleNext_400Regular,
    AtkinsonHyperlegibleNext_400Regular_Italic,
    AtkinsonHyperlegibleNext_600SemiBold,
    AtkinsonHyperlegibleNext_700Bold,
  });

  const tema = useTemaAtual();
  const idioma = useIdiomaDaPagina();
  useEffect(() => {
    if (carregadas || erro) SplashScreen.hideAsync().catch(() => {});
  }, [carregadas, erro]);

  // Com erro de fonte, segue com a fonte do sistema em vez de travar no splash.
  if (!carregadas && !erro) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ContaProvider>
        <StatusBar style={tema === 'escuro' ? 'light' : 'dark'} />
        <Stack key={`${tema}-${idioma}`} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cor.papel } }} />
      </ContaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Erro de render em qualquer tela (por exemplo, um link com parâmetro estranho):
 * mostra uma saída em vez de derrubar o app inteiro. Detalhes do erro não aparecem.
 */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const tema = useTemaAtual();
  return (
    <View style={styles.erro}>
      <StatusBar style={tema === 'escuro' ? 'light' : 'dark'} />
      <Text style={styles.erroTitulo}>{t('Algo deu errado nesta tela')}</Text>
      <Text style={styles.erroTexto}>{t('Volte para o início: todas as posturas continuam lá.')}</Text>
      <Pressable
        testID="erro-inicio"
        accessibilityRole="button"
        style={styles.erroBotao}
        onPress={() => {
          router.replace('/');
          retry();
        }}
      >
        <Text style={styles.erroBotaoTxt}>{t('Voltar ao início')}</Text>
      </Pressable>
    </View>
  );
}

const styles = criarEstilos(() => ({
  erro: { flex: 1, backgroundColor: cor.papel, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  erroTitulo: { fontFamily: fonte.nome, fontSize: tam.titulo, color: cor.contorno, textAlign: 'center' },
  erroTexto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 26, color: cor.tinta2, textAlign: 'center' },
  erroBotao: {
    marginTop: 12,
    minHeight: 52,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: cor.acao,
    alignItems: 'center',
    justifyContent: 'center',
  },
  erroBotaoTxt: { fontFamily: fonte.negrito, fontSize: tam.corpo, color: cor.inverso },
}));
