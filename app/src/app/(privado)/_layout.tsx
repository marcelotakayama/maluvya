import { Redirect, Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { NovoAceite } from '@/components/conta/NovoAceite';
import { Carregando, SemServidor } from '@/components/conta/Espera';
import { useConta } from '@/lib/conta/ContaProvider';
import { esquecerDestino, guardarDestino } from '@/lib/conta/destino';
import { NovidadesProvider } from '@/lib/NovidadesProvider';
import { AvisoFavorito } from '@/components/AvisoFavorito';
import { FavoritosProvider } from '@/lib/favoritos/FavoritosProvider';
import { ProntasProvider } from '@/lib/sequencias/ProntasProvider';
import { SequenciasProvider } from '@/lib/sequencias/SequenciasProvider';
import { cor } from '@/theme/tokens';

/**
 * Tudo neste grupo exige conta. O HTML estático da web para em "carregando", igual ao primeiro
 * render do navegador. Quem abre um link sem estar logado entra e volta para a página pedida.
 */
export default function LayoutPrivado() {
  const { estado } = useConta();
  const { status } = estado;

  // Já entrou: o destino guardado cumpriu o papel.
  useEffect(() => {
    if (status === 'logado') esquecerDestino();
  }, [status]);

  if (status === 'carregando') return <Carregando />;
  if (status === 'indisponivel' || status === 'sem_servidor') return <SemServidor />;
  if (status === 'anonimo') return estado.saiu ? <Redirect href="/conta/entrar" /> : <IrParaEntrada />;
  if (estado.aceitePendente) return <NovoAceite />;
  return (
    <SequenciasProvider key={estado.email} email={estado.email}>
      <ProntasProvider email={estado.email}>
        <NovidadesProvider>
          <FavoritosProvider email={estado.email}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cor.papel } }} />
            <AvisoFavorito />
          </FavoritosProvider>
        </NovidadesProvider>
      </ProntasProvider>
    </SequenciasProvider>
  );
}

function IrParaEntrada() {
  guardarDestino(usePathname());
  return <Redirect href="/conta/entrar" />;
}
