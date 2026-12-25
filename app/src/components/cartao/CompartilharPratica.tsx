import { useRef, useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Aviso, Botao, Link } from '@/components/conta/Formulario';
import { t } from '@/lib/idioma';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';
import { CartaoDaPratica } from './CartaoDaPratica';
import type { Compartilhavel, DadosDoCartao } from './tipos';

/** Botão do fim da prática que mostra a imagem pronta antes de mandar. */
export function CompartilharPratica(dados: DadosDoCartao) {
  const insets = useSafeAreaInsets();
  const cartao = useRef<Compartilhavel>(null);
  const [aberto, setAberto] = useState(false);
  const [recado, setRecado] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const fechar = () => {
    setAberto(false);
    setRecado(null);
  };
  async function mandar() {
    setOcupado(true);
    setRecado((await cartao.current?.compartilhar()) ?? null);
    setOcupado(false);
  }
  return (
    <>
      <Botao testID="criar-imagem" secundario rotulo={t('Criar imagem para compartilhar')} onPress={() => setAberto(true)} />
      {aberto && (
        <Modal visible animationType="slide" onRequestClose={fechar}>
          <ScrollView
            style={styles.tela}
            contentContainerStyle={[styles.coluna, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
          >
            <Text style={styles.titulo} accessibilityRole="header">
              {t('Imagem para compartilhar')}
            </Text>
            <CartaoDaPratica ref={cartao} {...dados} />
            <Text style={styles.texto}>{t('A imagem não leva o seu nome. Ela só sai daqui se você mandar.')}</Text>
            <View style={styles.acoes}>
              {recado ? <Aviso tipo="info" texto={recado} /> : null}
              <Botao testID="compartilhar-imagem" rotulo={t('Compartilhar')} ocupado={ocupado} onPress={mandar} />
              <Link testID="fechar-imagem" rotulo={t('Fechar')} onPress={fechar} />
            </View>
          </ScrollView>
        </Modal>
      )}
    </>
  );
}

const styles = criarEstilos(() => ({
  tela: { flex: 1, backgroundColor: cor.papel },
  coluna: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 20, gap: 18 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.titulo, color: cor.contorno, textAlign: 'center' },
  texto: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2, textAlign: 'center' },
  acoes: { gap: 12 },
}));
