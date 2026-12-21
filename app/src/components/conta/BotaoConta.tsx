import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useConta } from '@/lib/conta/ContaProvider';
import { toqueSelecao } from '@/lib/haptics';
import { alvo, cor, fonte, tam, traco } from '@/theme/tokens';

/** Entrada da conta no topo da lista. Some quando o servidor de contas não está configurado. */
export function BotaoConta() {
  const { estado } = useConta();
  if (estado.status === 'indisponivel') return null;

  const primeiroNome = estado.status === 'logado' ? estado.perfil?.nome.split(/\s+/)[0] : undefined;
  const rotulo = estado.status === 'anonimo' ? 'Entrar' : (primeiroNome ?? 'Conta');

  return (
    <Pressable
      testID="botao-conta"
      onPress={() => {
        toqueSelecao();
        router.push('/conta');
      }}
      style={styles.botao}
      accessibilityRole="button"
      accessibilityLabel={estado.status === 'logado' ? `Sua conta, ${primeiroNome ?? ''}` : 'Entrar ou criar conta'}
    >
      <Text style={styles.txt} numberOfLines={1}>
        {rotulo}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  botao: {
    minHeight: alvo,
    maxWidth: 160,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: traco,
    borderColor: cor.contorno,
    backgroundColor: cor.branco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txt: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
});
