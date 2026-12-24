import { Redirect, Stack, type Href } from 'expo-router';
import { useConta } from '@/lib/conta/ContaProvider';
import { lerDestino } from '@/lib/conta/destino';
import { cor } from '@/theme/tokens';

/** Telas de quem ainda não entrou. Assim que a conta entra, sai daqui sozinho para a página pedida. */
export default function LayoutEntrada() {
  const { estado } = useConta();
  if (estado.status === 'logado') return <Redirect href={lerDestino() as Href} />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cor.papel } }} />;
}
