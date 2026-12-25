import { Redirect, Stack, type Href } from 'expo-router';
import { useState } from 'react';
import { useConta } from '@/lib/conta/ContaProvider';
import { lerDestino } from '@/lib/conta/destino';
import { cor } from '@/theme/tokens';

/** Telas de quem ainda não entrou. Assim que a conta entra, sai daqui sozinho para a página pedida. */
export default function LayoutEntrada() {
  const { estado } = useConta();
  if (estado.status === 'logado') return <IrParaDestino />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cor.papel } }} />;
}

/** Guarda o destino ao abrir: a tela de baixo o esquece assim que a conta entra. */
function IrParaDestino() {
  const [destino] = useState(lerDestino);
  return <Redirect href={destino as Href} />;
}
