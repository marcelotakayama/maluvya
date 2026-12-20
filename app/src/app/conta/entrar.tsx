import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useRef, useState } from 'react';
import { Aviso, Botao, Campo, Link, TelaConta, type CampoRef } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';
import { errosPorCampo, esquemaEntrar } from '@/lib/conta/validacao';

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
    const v = esquemaEntrar.safeParse({ email, senha });
    if (!v.success) return setErros(errosPorCampo(v.error));
    setErros({});
    setOcupado(true);
    const r = await entrar(v.data.email, v.data.senha);
    setOcupado(false);
    if (r.ok) return router.dismissTo('/conta');
    if (r.erro === 'email_nao_confirmado') return router.push('/conta/verificar');
    setAviso(MENSAGEM_ERRO[r.erro]);
  }

  return (
    <>
      <Head>
        <title>Entrar · Maluvya</title>
        <meta name="robots" content="noindex" />
      </Head>
      <TelaConta titulo="Entrar">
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
        <Link rotulo="Ainda não tenho conta" onPress={() => router.replace('/conta/cadastro')} />
      </TelaConta>
    </>
  );
}
