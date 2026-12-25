import { Redirect, Stack, usePathname, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { NovoAceite } from '@/components/conta/NovoAceite';
import { Carregando, SemServidor } from '@/components/conta/Espera';
import { AbrirLembrete } from '@/components/AbrirLembrete';
import { AvisoFavorito } from '@/components/AvisoFavorito';
import { AnotacoesProvider } from '@/lib/AnotacoesProvider';
import { abertaSemConta } from '@/lib/abertas';
import { useConta } from '@/lib/conta/ContaProvider';
import { esquecerDestino, guardarDestino } from '@/lib/conta/destino';
import { FavoritosProvider } from '@/lib/favoritos/FavoritosProvider';
import { HistoricoProvider } from '@/lib/HistoricoProvider';
import { NovidadesProvider } from '@/lib/NovidadesProvider';
import { ProntasProvider } from '@/lib/sequencias/ProntasProvider';
import { SequenciasProvider } from '@/lib/sequencias/SequenciasProvider';
import { cor } from '@/theme/tokens';

/**
 * O portão: neste grupo tudo exige conta, menos a biblioteca na web (lib/abertas.ts), que também sai
 * pronta no HTML estático. Quem abre outro link sem estar logado entra e volta para a página pedida.
 */
export default function LayoutPrivado() {
  const { estado } = useConta();
  const { status } = estado;
  const caminho = useCaminhoPedido();

  // Já entrou: o destino guardado cumpriu o papel.
  useEffect(() => {
    if (status === 'logado') esquecerDestino();
  }, [status]);

  if (status === 'logado' && estado.aceitePendente) return <NovoAceite />;
  if (status === 'logado' || abertaSemConta(caminho)) return <Telas email={status === 'logado' ? estado.email : null} />;
  if (status === 'carregando') return <Carregando />;
  if (status === 'indisponivel' || status === 'sem_servidor') return <SemServidor />;
  return estado.saiu ? <Redirect href="/conta/entrar" /> : <IrParaEntrada key={caminho} caminho={caminho} />;
}

/** A última página deste grupo. Com o login aberto por cima, o endereço é o dele, e a de baixo continua como estava. */
function useCaminhoPedido(): string {
  const atual = usePathname();
  const aqui = useSegments()[0] === '(privado)';
  const [caminho, setCaminho] = useState(atual);
  if (aqui && atual !== caminho) setCaminho(atual);
  return aqui ? atual : caminho;
}

function Telas({ email }: { email: string | null }) {
  // Entrar não refaz a tela aberta. Trocar de conta (ou sair) refaz: nada de uma sobra para a outra.
  const [{ anterior, vez }, setConta] = useState({ anterior: email, vez: 0 });
  if (email !== anterior) setConta({ anterior: email, vez: anterior === null ? vez : vez + 1 });
  return (
    <SequenciasProvider key={vez} email={email}>
      <ProntasProvider email={email}>
        <NovidadesProvider>
          <HistoricoProvider email={email}>
            <FavoritosProvider email={email}>
              <AnotacoesProvider email={email}>
                <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cor.papel } }} />
                <AvisoFavorito />
                <AbrirLembrete />
              </AnotacoesProvider>
            </FavoritosProvider>
          </HistoricoProvider>
        </NovidadesProvider>
      </ProntasProvider>
    </SequenciasProvider>
  );
}

function IrParaEntrada({ caminho }: { caminho: string }) {
  // Uma vez só: depois do redirecionamento, o endereço da janela já é o do login.
  useState(() => guardarDestino(Platform.OS === 'web' ? caminho + window.location.search : caminho));
  return <Redirect href="/conta/entrar" />;
}
