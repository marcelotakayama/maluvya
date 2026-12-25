import { Text, View } from 'react-native';
import { Aviso, Botao } from '@/components/conta/Formulario';
import { useConta } from '@/lib/conta/ContaProvider';
import { useEnvio } from '@/lib/conta/useEnvio';
import { cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** Para quem desligou o histórico e quer voltar a guardar. */
export function LigarHistorico() {
  const { mudarPreferencias } = useConta();
  const { aviso, ocupado, enviar } = useEnvio();
  return (
    <View style={styles.cartao}>
      <Text style={styles.titulo} accessibilityRole="header">
        {t('O histórico está desligado')}
      </Text>
      <Text style={styles.texto}>
        {t(
          'Um calendário mostra os dias em que você praticou e há quantas semanas vem praticando. Só você vê, e dá para apagar quando quiser.',
        )}
      </Text>
      {aviso ? <Aviso texto={aviso} /> : null}
      <Botao
        testID="ligar-historico"
        secundario
        rotulo={t('Voltar a guardar')}
        ocupado={ocupado}
        onPress={() => void enviar(() => mudarPreferencias({ historico: true }))}
      />
    </View>
  );
}

const styles = criarEstilos(() => ({
  cartao: { padding: 18, gap: 10, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.folha },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  texto: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.contorno },
}));
