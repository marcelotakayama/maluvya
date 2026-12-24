import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useConta } from '@/lib/conta/ContaProvider';
import { toqueSelecao } from '@/lib/haptics';
import { useNovidades } from '@/lib/NovidadesProvider';
import { alvo, cor, fonte, tam, traco } from '@/theme/tokens';

/** Botão da conta no topo da lista, com o primeiro nome de quem está logado. */
export function BotaoConta() {
  const { estado } = useConta();

  const primeiroNome = estado.status === 'logado' ? estado.perfil?.nome.split(/\s+/)[0] : undefined;
  const rotulo = primeiroNome ?? 'Conta';
  const { respostas, painel } = useNovidades();
  const temNovidade = respostas + painel > 0;

  return (
    <Pressable
      testID="botao-conta"
      onPress={() => {
        toqueSelecao();
        router.push('/conta');
      }}
      style={styles.botao}
      accessibilityRole="button"
      accessibilityLabel={`Sua conta${primeiroNome ? `, ${primeiroNome}` : ''}${temNovidade ? ', com novidades' : ''}`}
    >
      <Text style={styles.txt} numberOfLines={1}>
        {rotulo}
      </Text>
      {temNovidade && <View testID="conta-novidade" style={styles.ponto} />}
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
  ponto: {
    position: 'absolute',
    top: -2,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: traco,
    borderColor: cor.contorno,
    backgroundColor: cor.bochecha,
  },
  txt: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
});
