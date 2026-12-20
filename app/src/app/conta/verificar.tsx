import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useState } from 'react';
import { Aviso, Botao, Campo, Link, TelaConta } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';
import { esquemaCodigo } from '@/lib/conta/validacao';

/** Mesmo intervalo do max_frequency do Auth (supabase/config.jsonc). */
const ESPERA_REENVIO = 60;

export default function Verificar() {
  const { emailPendente, verificar, reenviar } = useConta();
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const [aviso, setAviso] = useState<{ texto: string; tipo: 'erro' | 'info' } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [espera, setEspera] = useState(ESPERA_REENVIO);

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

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
    const v = esquemaCodigo.safeParse(codigo.trim());
    if (!v.success) return setErro(v.error.issues[0]?.message);
    setErro(undefined);
    setOcupado(true);
    const r = await verificar(v.data);
    setOcupado(false);
    if (r.ok) return router.dismissTo('/conta');
    setAviso({ texto: MENSAGEM_ERRO[r.erro], tipo: 'erro' });
  }

  async function pedirOutro() {
    setAviso(null);
    const r = await reenviar();
    setEspera(ESPERA_REENVIO);
    setAviso(r.ok ? { texto: 'Se houver uma conta esperando confirmação, um novo código foi enviado.', tipo: 'info' } : { texto: MENSAGEM_ERRO[r.erro], tipo: 'erro' });
  }

  return (
    <>
      <Head>
        <title>Confirmar e-mail · Maluvya</title>
        <meta name="robots" content="noindex" />
      </Head>
      <TelaConta titulo="Confirmar e-mail" apoio={`Digite o código de 6 números enviado para ${emailPendente}. Ele vale por 15 minutos.`}>
        {aviso ? <Aviso texto={aviso.texto} tipo={aviso.tipo} /> : null}
        <Campo
          testID="codigo"
          rotulo="Código"
          value={codigo}
          onChangeText={(t) => setCodigo(t.replace(/\D/g, '').slice(0, 6))}
          erro={erro}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={6}
          returnKeyType="go"
          onSubmitEditing={enviar}
          style={{ fontSize: 26, letterSpacing: 8 }}
        />
        <Botao testID="confirmar" rotulo="Confirmar" onPress={enviar} ocupado={ocupado} />
        {espera > 0 ? (
          <Link rotulo={`Pedir outro código em ${espera} s`} onPress={() => {}} />
        ) : (
          <Link testID="reenviar" rotulo="Pedir outro código" onPress={pedirOutro} />
        )}
      </TelaConta>
    </>
  );
}
