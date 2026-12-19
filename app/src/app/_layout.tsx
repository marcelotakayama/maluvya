import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

// Esqueleto da Fase 2: a navegação, o tema e as fontes entram na Fase 3.
export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
