import { router } from 'expo-router';
import { useState } from 'react';
import { CampoFator } from '@/components/conta/CampoFator';
import { Aviso, Botao, Campo, CampoCodigo, Link, TelaConta } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { useEnvio } from '@/lib/conta/useEnvio';

export default function TrocarEmail() {
  const { estado, trocarEmail, confirmarEmail } = useConta();
  const [novoEmail, setNovoEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [codigoFator, setCodigoFator] = useState('');
  const [pedido, setPedido] = useState(false);
  const [codigoAtual, setCodigoAtual] = useState('');
  const [codigoNovo, setCodigoNovo] = useState('');
  const { erros, aviso, ocupado, enviar } = useEnvio();
  const atual = estado.status === 'logado' ? estado.email : '';

  async function pedir() {
    if (await enviar(() => trocarEmail({ novoEmail, senha, codigoFator }))) setPedido(true);
  }
  async function confirmar() {
    if (await enviar(() => confirmarEmail({ novoEmail, codigoAtual, codigoNovo }))) router.dismissTo('/conta');
  }

  if (pedido) {
    return (
      <TelaConta titulo="Confirme os dois e-mails" apoio="Mandamos um código para cada endereço. Eles valem por 15 minutos.">
        {aviso ? <Aviso texto={aviso} /> : null}
        <CampoCodigo
          testID="codigo-atual"
          rotulo={`Código enviado para ${atual}`}
          value={codigoAtual}
          onChangeText={setCodigoAtual}
          erro={erros.codigoAtual}
        />
        <CampoCodigo
          testID="codigo-novo"
          rotulo={`Código enviado para ${novoEmail.trim()}`}
          value={codigoNovo}
          onChangeText={setCodigoNovo}
          erro={erros.codigoNovo}
        />
        <Botao testID="confirmar-email" rotulo="Confirmar" onPress={confirmar} ocupado={ocupado} />
        <Link rotulo="Começar de novo" onPress={() => setPedido(false)} />
      </TelaConta>
    );
  }

  return (
    <TelaConta titulo="Trocar o e-mail" apoio={`Hoje sua conta usa ${atual}. Você vai precisar abrir os dois e-mails.`}>
      {aviso ? <Aviso texto={aviso} /> : null}
      <Campo
        testID="novo-email"
        rotulo="E-mail novo"
        value={novoEmail}
        onChangeText={setNovoEmail}
        erro={erros.novoEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
      />
      <Campo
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
        onSubmitEditing={pedir}
      />
      <CampoFator value={codigoFator} onChangeText={setCodigoFator} erro={erros.codigoFator} />
      <Botao testID="pedir-troca" rotulo="Enviar os códigos" onPress={pedir} ocupado={ocupado} />
    </TelaConta>
  );
}
