import { useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Aviso, Botao } from '@/components/conta/Formulario';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';
import type { Recurso } from '@/lib/useRecurso';
import { cor } from '@/theme/tokens';

/** Espera, erro com "tentar de novo" ou o conteúdo. Com dados na tela, uma falha ao atualizar não apaga nada. */
export function ComRecurso<T>({
  recurso,
  children,
}: {
  recurso: Pick<Recurso<T>, 'dados' | 'erro' | 'recarregar'>;
  children: (dados: T) => ReactNode;
}) {
  const [ocupado, setOcupado] = useState(false);
  if (recurso.dados) return children(recurso.dados);
  if (!recurso.erro)
    return <ActivityIndicator size="large" color={cor.contorno} style={{ marginTop: 32 }} accessibilityLabel="Carregando" />;
  return (
    <View style={{ gap: 14 }}>
      <Aviso texto={MENSAGEM_ERRO[recurso.erro]} />
      {recurso.erro !== 'inexistente' && (
        <Botao
          testID="tentar-de-novo"
          rotulo="Tentar de novo"
          ocupado={ocupado}
          onPress={async () => {
            setOcupado(true);
            await recurso.recarregar();
            setOcupado(false);
          }}
        />
      )}
    </View>
  );
}
