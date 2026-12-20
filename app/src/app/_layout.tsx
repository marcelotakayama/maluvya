import { YoungSerif_400Regular } from '@expo-google-fonts/young-serif';
import {
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_400Regular_Italic,
  AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_700Bold,
} from '@expo-google-fonts/atkinson-hyperlegible-next';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ContaProvider } from '@/lib/conta/ContaProvider';
import { cor } from '@/theme/tokens';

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

  useEffect(() => {
    if (carregadas || erro) SplashScreen.hideAsync().catch(() => {});
  }, [carregadas, erro]);

  // Com erro de fonte, segue com a fonte do sistema em vez de travar no splash.
  if (!carregadas && !erro) return null;

  return (
    <ContaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cor.papel } }} />
    </ContaProvider>
  );
}
