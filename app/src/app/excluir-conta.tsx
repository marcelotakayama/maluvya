import { router } from 'expo-router';
import { Text } from 'react-native';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** Página aberta, sem login: a Play Store exige um endereço público que explique a exclusão. */
export default function ComoExcluirConta() {
  return (
    <>
      <TelaConta titulo={t('Excluir a conta do Maluvya')}>
        <Text style={styles.texto}>
          {t('Entre na sua conta, abra Sua conta, toque em Excluir minha conta e confirme com a senha. Funciona no app e aqui no site.')}
        </Text>
        <Text style={styles.texto}>
          {t('Seu nome, e-mail, senha, aceites e sessões são apagados na hora. As cópias de segurança são apagadas conforme vencem.')}
        </Text>
        <Botao rotulo={t('Entrar e excluir a conta')} onPress={() => router.push('/conta/excluir')} />
      </TelaConta>
    </>
  );
}

const styles = criarEstilos(() => ({
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 26, color: cor.contorno },
}));
