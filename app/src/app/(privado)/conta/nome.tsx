import { router } from 'expo-router';
import { useState } from 'react';
import { Aviso, Botao, Campo, TelaConta } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { useEnvio } from '@/lib/conta/useEnvio';

export default function TrocarNome() {
  const { estado, mudarNome } = useConta();
  const [nome, setNome] = useState(estado.status === 'logado' ? (estado.perfil?.nome ?? '') : '');
  const { erros, aviso, ocupado, enviar } = useEnvio();

  async function salvar() {
    if (await enviar(() => mudarNome(nome))) router.dismissTo('/conta');
  }

  return (
    <TelaConta titulo="Seu nome">
      {aviso ? <Aviso texto={aviso} /> : null}
      <Campo
        testID="nome"
        rotulo="Nome"
        value={nome}
        onChangeText={setNome}
        erro={erros.nome}
        autoComplete="name"
        textContentType="name"
        returnKeyType="go"
        onSubmitEditing={salvar}
      />
      <Botao testID="salvar-nome" rotulo="Salvar" onPress={salvar} ocupado={ocupado} />
    </TelaConta>
  );
}
