import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { CampoFator } from '@/components/conta/CampoFator';
import { Aviso, Botao, Campo, CampoCodigo, Link, TelaConta } from '@/components/conta/Formulario';
import { PedirOutroCodigo } from '@/components/conta/PedirOutroCodigo';
import { useConta } from '@/lib/conta/ContaProvider';
import { useEnvio } from '@/lib/conta/useEnvio';
import { t } from '@/lib/idioma';

export default function Recuperar() {
  const { recuperar, redefinir } = useConta();
  const [email, setEmail] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [senha, setSenha] = useState('');
  const [codigoFator, setCodigoFator] = useState('');
  const { erros, aviso, ocupado, enviar } = useEnvio();

  const pedirCodigo = async () => {
    if (await enviar(() => recuperar(email))) setEnviado(true);
  };
  // Deu certo: a conta já entra, e o layout leva para o app.
  const trocar = () => enviar(() => redefinir({ email, codigo, senha, codigoFator }));

  return (
    <>
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      {enviado ? (
        <TelaConta
          titulo={t('Nova senha')}
          apoio={t('Se houver uma conta com {email}, um código de 8 números chegou nesse e-mail. Ele vale por 15 minutos.', {
            email: email.trim(),
          })}
        >
          {aviso ? <Aviso texto={aviso} /> : null}
          <CampoCodigo testID="codigo" rotulo={t('Código')} value={codigo} onChangeText={setCodigo} erro={erros.codigo} />
          <Campo
            testID="senha-nova"
            rotulo={t('Senha nova')}
            value={senha}
            onChangeText={setSenha}
            erro={erros.senha}
            dica={t('Pelo menos 8 caracteres. Suas outras sessões serão encerradas.')}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={trocar}
          />
          <CampoFator value={codigoFator} onChangeText={setCodigoFator} erro={erros.codigoFator} />
          <Botao testID="redefinir" rotulo={t('Trocar a senha e entrar')} onPress={trocar} ocupado={ocupado} />
          <PedirOutroCodigo pedir={() => recuperar(email)} />
          <Link rotulo={t('Usar outro e-mail')} onPress={() => setEnviado(false)} />
        </TelaConta>
      ) : (
        <TelaConta titulo={t('Esqueci minha senha')} apoio={t('Vamos mandar um código de 8 números para o e-mail da sua conta.')}>
          {aviso ? <Aviso texto={aviso} /> : null}
          <Campo
            testID="email"
            rotulo={t('E-mail')}
            value={email}
            onChangeText={setEmail}
            erro={erros.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="go"
            onSubmitEditing={pedirCodigo}
          />
          <Botao testID="pedir-codigo" rotulo={t('Enviar código')} onPress={pedirCodigo} ocupado={ocupado} />
          <Link rotulo={t('Voltar para o login')} onPress={() => router.dismissTo('/conta/entrar')} />
        </TelaConta>
      )}
    </>
  );
}
