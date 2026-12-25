import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { Aviso, Botao, CampoCodigo, TelaConta } from '@/components/conta/Formulario';
import { PedirOutroCodigo } from '@/components/conta/PedirOutroCodigo';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';

export default function Verificar() {
  const { emailPendente, verificar, reenviar } = useConta();
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // Sem e-mail na memória (recarregou a página, abriu o link direto): volta para o início do fluxo.
  if (!emailPendente) {
    return (
      <TelaConta titulo="Confirmar e-mail" apoio="Comece pelo cadastro ou pelo login para receber um código.">
        <Botao rotulo="Criar conta" onPress={() => router.replace('/conta/cadastro')} />
        <Botao secundario rotulo="Entrar" onPress={() => router.replace('/conta/entrar')} />
      </TelaConta>
    );
  }

  async function enviar() {
    setAviso(null);
    setErro(undefined);
    setOcupado(true);
    const r = await verificar(codigo);
    setOcupado(false);
    if (r.ok) return; // o layout leva para o app
    if (r.campos?.codigo) return setErro(r.campos.codigo);
    setAviso(MENSAGEM_ERRO[r.erro]);
  }

  return (
    <>
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      <TelaConta titulo="Confirmar e-mail" apoio={`Digite o código de 8 números enviado para ${emailPendente}. Ele vale por 15 minutos.`}>
        {aviso ? <Aviso texto={aviso} /> : null}
        <CampoCodigo
          testID="codigo"
          rotulo="Código"
          value={codigo}
          onChangeText={setCodigo}
          erro={erro}
          returnKeyType="go"
          onSubmitEditing={enviar}
        />
        <Botao testID="confirmar" rotulo="Confirmar" onPress={enviar} ocupado={ocupado} />
        <PedirOutroCodigo pedir={reenviar} />
      </TelaConta>
    </>
  );
}
