import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useConta } from '@/lib/conta/ContaProvider';
import { useComConta } from '@/lib/conta/useComConta';
import { toqueSelecao } from '@/lib/haptics';
import { useNovidades } from '@/lib/NovidadesProvider';
import { alvo, cor, fonte, tam, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** Botão da conta no topo da lista, com o primeiro nome de quem está logado. */
export function BotaoConta() {
  const { estado } = useConta();

  const comConta = useComConta();
  const anonimo = estado.status === 'anonimo';
  const primeiroNome = estado.status === 'logado' ? estado.perfil?.nome.split(/\s+/)[0] : undefined;
  const rotulo = primeiroNome ?? (anonimo ? t('Entrar') : t('Conta'));
  const { respostas, painel } = useNovidades();
  const temNovidade = respostas + painel > 0;

  return (
    <Pressable
      testID="botao-conta"
      onPress={() => {
        toqueSelecao();
        comConta('/', () => router.push('/conta'));
      }}
      style={styles.botao}
      accessibilityRole="button"
      accessibilityLabel={
        anonimo ? t('Entrar') : [t('Sua conta'), primeiroNome, temNovidade && t('com novidades')].filter(Boolean).join(', ')
      }
    >
      <Text style={styles.txt} numberOfLines={1}>
        {rotulo}
      </Text>
      {temNovidade && <View testID="conta-novidade" style={styles.ponto} />}
    </Pressable>
  );
}

const styles = criarEstilos(() => ({
  botao: {
    minHeight: alvo,
    maxWidth: 160,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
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
    borderColor: cor.borda,
    backgroundColor: cor.bochecha,
  },
  txt: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
}));
