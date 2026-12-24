import { router } from 'expo-router';
import { useState } from 'react';
import { CampoFator } from '@/components/conta/CampoFator';
import { Aviso, Botao, Campo, Link, TelaConta } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { useEnvio } from '@/lib/conta/useEnvio';

export default function ExcluirConta() {
  const { excluirConta } = useConta();
  const [senha, setSenha] = useState('');
  const [codigoFator, setCodigoFator] = useState('');
  const { erros, aviso, ocupado, enviar } = useEnvio();

  return (
    <TelaConta titulo="Excluir a conta" apoio="Seu nome, e-mail e tudo o que está na conta serão apagados agora. Não dá para desfazer.">
      {aviso ? <Aviso texto={aviso} /> : null}
      <Campo
        testID="senha"
        rotulo="Digite sua senha para confirmar"
        value={senha}
        onChangeText={setSenha}
        erro={erros.senha}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
      />
      <CampoFator value={codigoFator} onChangeText={setCodigoFator} erro={erros.codigoFator} />
      <Botao
        testID="excluir-conta"
        rotulo="Excluir para sempre"
        onPress={() => void enviar(() => excluirConta({ senha, codigoFator }))}
        ocupado={ocupado}
      />
      <Link rotulo="Manter a conta" onPress={() => router.dismissTo('/conta')} />
    </TelaConta>
  );
}
