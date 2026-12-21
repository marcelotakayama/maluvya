import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useRef, useState } from 'react';
import { Aviso, Botao, Caixa, Campo, Link, TelaConta, type CampoRef } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';
import { errosPorCampo, esquemaCadastro } from '@/lib/conta/validacao';

export default function Cadastro() {
  const { cadastrar } = useConta();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [maiorDeIdade, setMaiorDeIdade] = useState(false);
  const [aceite, setAceite] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const refEmail = useRef<CampoRef>(null);
  const refSenha = useRef<CampoRef>(null);

  async function enviar() {
    setAviso(null);
    const v = esquemaCadastro.safeParse({ nome, email, senha, maiorDeIdade, aceite });
    if (!v.success) return setErros(errosPorCampo(v.error));
    setErros({});
    setOcupado(true);
    const r = await cadastrar(v.data);
    setOcupado(false);
    if (r.ok) return router.push('/conta/verificar');
    if (r.erro === 'senha_vazada' || r.erro === 'senha_fraca') return setErros({ senha: MENSAGEM_ERRO[r.erro] });
    setAviso(MENSAGEM_ERRO[r.erro]);
  }

  return (
    <>
      <Head>
        <title>Criar conta · Maluvya</title>
        <meta name="robots" content="noindex" />
      </Head>
      <TelaConta titulo="Criar conta" apoio="Vamos mandar um código de 6 números para confirmar seu e-mail.">
        {aviso ? <Aviso texto={aviso} /> : null}
        <Campo
          testID="nome"
          rotulo="Nome"
          value={nome}
          onChangeText={setNome}
          erro={erros.nome}
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => refEmail.current?.focus()}
        />
        <Campo
          ref={refEmail}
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
          dica="Pelo menos 8 caracteres. Uma frase curta é fácil de lembrar e difícil de adivinhar."
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <Caixa testID="maior-de-idade" marcada={maiorDeIdade} onAlternar={() => setMaiorDeIdade((m) => !m)} erro={erros.maiorDeIdade}>
          Tenho 18 anos ou mais.
        </Caixa>
        <Caixa testID="aceite" marcada={aceite} onAlternar={() => setAceite((a) => !a)} erro={erros.aceite}>
          Li e aceito os Termos de Uso e a Política de Privacidade.
        </Caixa>
        <Botao testID="criar-conta" rotulo="Criar conta" onPress={enviar} ocupado={ocupado} />
        <Link rotulo="Já tenho conta" onPress={() => router.replace('/conta/entrar')} />
      </TelaConta>
    </>
  );
}
