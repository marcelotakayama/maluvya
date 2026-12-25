import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { Aviso, Botao, CampoCodigo } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { useEnvio } from '@/lib/conta/useEnvio';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/**
 * Telas com poder de admin: pede a segunda etapa antes de mostrar. Para os outros papéis, passa
 * direto. Só poupa a pessoa de um erro: quem barra de verdade é a API (`segundo_fator`).
 */
export function ComDuasEtapas({ children }: { children: () => ReactNode }) {
  const { estado } = useConta();
  if (estado.status !== 'logado') return null;
  if (estado.perfil?.papel !== 'admin' || estado.duasEtapas === 'confirmado') return children();
  return estado.duasEtapas === 'pendente' ? <InformarCodigo /> : <Ativar />;
}

function Ativar() {
  return (
    <View style={styles.bloco}>
      <Text style={styles.texto}>
        {t(
          'Quem administra vê dados de outras pessoas. Por isso, além da senha, esta área pede um código do seu celular. Você configura uma vez só.',
        )}
      </Text>
      <Botao
        testID="ativar-duas-etapas"
        rotulo={t('Ativar a verificação em duas etapas')}
        onPress={() => router.push('/conta/duas-etapas')}
      />
    </View>
  );
}

function InformarCodigo() {
  const { confirmarDuasEtapas } = useConta();
  const [codigo, setCodigo] = useState('');
  const { erros, aviso, ocupado, enviar } = useEnvio();
  const confirmar = () => void enviar(() => confirmarDuasEtapas({ codigo }));
  return (
    <View style={styles.bloco}>
      <Text style={styles.texto}>{t('Abra o aplicativo autenticador no celular e digite o código do Maluvya.')}</Text>
      {aviso ? <Aviso texto={aviso} /> : null}
      <CampoCodigo
        testID="codigo-fator"
        numeros={6}
        rotulo={t('Código do aplicativo')}
        value={codigo}
        onChangeText={setCodigo}
        erro={erros.codigo}
        returnKeyType="go"
        onSubmitEditing={confirmar}
      />
      <Botao testID="confirmar-fator" rotulo={t('Continuar')} onPress={confirmar} ocupado={ocupado} />
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 18, maxWidth: 480 },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
}));
