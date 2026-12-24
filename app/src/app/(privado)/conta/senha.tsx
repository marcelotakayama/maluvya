import { useState } from 'react';
import { CampoFator } from '@/components/conta/CampoFator';
import { Aviso, Botao, Campo, TelaConta } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { useEnvio } from '@/lib/conta/useEnvio';

export default function TrocarSenha() {
  const { trocarSenha } = useConta();
  const [senhaAtual, setSenhaAtual] = useState('');
  const [senhaNova, setSenhaNova] = useState('');
  const [codigoFator, setCodigoFator] = useState('');
  const [pronto, setPronto] = useState(false);
  const { erros, aviso, ocupado, enviar } = useEnvio();

  async function salvar() {
    if (await enviar(() => trocarSenha({ senhaAtual, senhaNova, codigoFator }))) setPronto(true);
  }

  if (pronto)
    return (
      <TelaConta titulo="Senha trocada" apoio="Suas outras sessões foram encerradas. Use a senha nova para entrar nos outros aparelhos." />
    );

  return (
    <TelaConta titulo="Trocar a senha" apoio="Esqueceu a senha atual? Saia da conta e toque em Esqueci minha senha.">
      {aviso ? <Aviso texto={aviso} /> : null}
      <Campo
        testID="senha-atual"
        rotulo="Senha atual"
        value={senhaAtual}
        onChangeText={setSenhaAtual}
        erro={erros.senhaAtual}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
      />
      <Campo
        testID="senha-nova"
        rotulo="Senha nova"
        value={senhaNova}
        onChangeText={setSenhaNova}
        erro={erros.senhaNova}
        dica="Pelo menos 8 caracteres. Suas outras sessões serão encerradas."
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={salvar}
      />
      <CampoFator value={codigoFator} onChangeText={setCodigoFator} erro={erros.codigoFator} />
      <Botao testID="salvar-senha" rotulo="Trocar a senha" onPress={salvar} ocupado={ocupado} />
    </TelaConta>
  );
}
