import { router } from 'expo-router';
import { Text } from 'react-native';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';

/** Página aberta, sem login: a Play Store exige um endereço público que explique a exclusão. */
export default function ComoExcluirConta() {
  return (
    <>
      <TelaConta titulo="Excluir a conta do Maluvya">
        <Text style={styles.texto}>
          Entre na sua conta, abra Sua conta, toque em Excluir minha conta e confirme com a senha. Funciona no app e aqui no site.
        </Text>
        <Text style={styles.texto}>
          Seu nome, e-mail, senha, aceites e sessões são apagados na hora. As cópias de segurança são apagadas conforme vencem.
        </Text>
        <Botao rotulo="Entrar e excluir a conta" onPress={() => router.push('/conta/excluir')} />
      </TelaConta>
    </>
  );
}

const styles = criarEstilos(() => ({
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 26, color: cor.contorno },
}));
