import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { cor, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

export function Carregando() {
  return (
    <View style={styles.centro}>
      <ActivityIndicator size="large" color={cor.contorno} accessibilityLabel={t('Carregando')} />
    </View>
  );
}

/** Não deu para saber se há sessão: não é o mesmo que estar sem conta, então não pede login. */
export function SemServidor() {
  const { estado, conferirSessao } = useConta();
  const [ocupado, setOcupado] = useState(false);
  if (estado.status === 'indisponivel') {
    return <TelaConta semVoltar titulo="Maluvya" apoio={t('Esta versão do app foi montada sem o endereço do servidor de contas.')} />;
  }
  return (
    <TelaConta semVoltar titulo={t('Sem conexão')} apoio={t('Não conseguimos falar com o servidor. Confira a internet e tente de novo.')}>
      <Botao
        testID="tentar-de-novo"
        rotulo={t('Tentar de novo')}
        ocupado={ocupado}
        onPress={async () => {
          setOcupado(true);
          await conferirSessao();
          setOcupado(false);
        }}
      />
    </TelaConta>
  );
}

const styles = criarEstilos(() => ({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: cor.papel },
}));
