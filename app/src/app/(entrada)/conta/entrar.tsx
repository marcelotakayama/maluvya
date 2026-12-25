import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useRef, useState } from 'react';
import { Platform } from 'react-native';
import { Aviso, Botao, Campo, Link, TelaConta, type CampoRef } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';

export default function Entrar() {
  const { entrar } = useConta();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const refSenha = useRef<CampoRef>(null);

  async function enviar() {
    setAviso(null);
    setErros({});
    setOcupado(true);
    const r = await entrar(email, senha);
    setOcupado(false);
    if (r.ok) return; // o layout leva para o app
    if (r.erro === 'email_nao_confirmado') return router.push('/conta/verificar');
    if (r.campos && Object.keys(r.campos).length) return setErros(r.campos);
    setAviso(MENSAGEM_ERRO[r.erro]);
  }

  return (
    <>
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      <TelaConta
        semVoltar
        pagina="Entrar"
        titulo="Entrar no Maluvya"
        apoio="Posturas de yoga, alongamento e mobilidade, explicadas passo a passo."
      >
        {aviso ? <Aviso texto={aviso} /> : null}
        <Campo
          testID="email"
          rotulo="E-mail"
          value={email}
          onChangeText={setEmail}
          erro={erros.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => refSenha.current?.focus()}
        />
        <Campo
          ref={refSenha}
          testID="senha"
          rotulo="Senha"
          value={senha}
          onChangeText={setSenha}
          erro={erros.senha}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={enviar}
        />
        <Botao testID="entrar" rotulo="Entrar" onPress={enviar} ocupado={ocupado} />
        <Link testID="esqueci" rotulo="Esqueci minha senha" onPress={() => router.push('/conta/recuperar')} />
        <Botao testID="ir-cadastro" secundario rotulo="Criar conta grátis" onPress={() => router.push('/conta/cadastro')} />
        {Platform.OS === 'web' ? (
          <Link testID="ver-posturas" rotulo="Ver as posturas sem conta" onPress={() => router.push('/posturas')} />
        ) : null}
      </TelaConta>
    </>
  );
}
