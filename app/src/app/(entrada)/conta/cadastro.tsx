import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useRef, useState } from 'react';
import { AceiteDocumentos } from '@/components/conta/AceiteDocumentos';
import { Aviso, Botao, Caixa, Campo, Link, TelaConta, type CampoRef } from '@/components/conta/Formulario';
import { EscolherIdioma } from '@/components/conta/EscolherIdioma';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';
import { t } from '@/lib/idioma';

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
    setErros({});
    setOcupado(true);
    // Quem valida é a API: as mensagens de cada campo vêm na resposta.
    const r = await cadastrar({ nome, email, senha, maiorDeIdade, aceite });
    setOcupado(false);
    if (r.ok) return router.push('/conta/verificar');
    if (r.campos && Object.keys(r.campos).length) return setErros(r.campos);
    if (r.erro === 'senha_fraca') return setErros({ senha: t(MENSAGEM_ERRO[r.erro]) });
    setAviso(t(MENSAGEM_ERRO[r.erro]));
  }

  return (
    <>
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      <TelaConta titulo={t('Criar conta')} apoio={t('Vamos mandar um código de 8 números para confirmar seu e-mail.')}>
        {aviso ? <Aviso texto={aviso} /> : null}
        <Campo
          testID="nome"
          rotulo={t('Nome')}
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
          rotulo={t('E-mail')}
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
          rotulo={t('Senha')}
          value={senha}
          onChangeText={setSenha}
          erro={erros.senha}
          dica={t('Pelo menos 8 caracteres. Uma frase curta é fácil de lembrar e difícil de adivinhar.')}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <Caixa testID="maior-de-idade" marcada={maiorDeIdade} onAlternar={() => setMaiorDeIdade((m) => !m)} erro={erros.maiorDeIdade}>
          {t('Tenho 18 anos ou mais.')}
        </Caixa>
        <AceiteDocumentos marcada={aceite} onAlternar={() => setAceite((a) => !a)} erro={erros.aceite} />
        <Botao testID="criar-conta" rotulo={t('Criar conta')} onPress={enviar} ocupado={ocupado} />
        <Link rotulo={t('Já tenho conta')} onPress={() => router.dismissTo('/conta/entrar')} />
        <EscolherIdioma semTitulo />
      </TelaConta>
    </>
  );
}
