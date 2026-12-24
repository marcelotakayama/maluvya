import { Modal, StyleSheet, Text, View } from 'react-native';
import { Aviso, Botao } from '@/components/conta/Formulario';
import { cor, fonte, raio, tam, traco } from '@/theme/tokens';

interface Props {
  titulo: string;
  texto: string;
  /** Opção segura, em destaque. */
  ficar: string;
  onFicar: () => void;
  /** Opção que perde alguma coisa. */
  seguir: string;
  onSeguir: () => void;
  ocupado?: boolean;
  erro?: string | null;
}

/** Pergunta antes de perder algo. Mesma aparência no celular e na web. */
export function Dialogo({ titulo, texto, ficar, onFicar, seguir, onSeguir, ocupado, erro }: Props) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onFicar} statusBarTranslucent>
      <View style={styles.fundo}>
        <View style={styles.caixa} accessibilityViewIsModal>
          <Text style={styles.titulo} accessibilityRole="header">
            {titulo}
          </Text>
          <Text style={styles.texto}>{texto}</Text>
          {erro ? <Aviso texto={erro} /> : null}
          <Botao testID="dialogo-ficar" rotulo={ficar} onPress={onFicar} />
          <Botao testID="dialogo-seguir" secundario rotulo={seguir} onPress={onSeguir} ocupado={ocupado} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(42,26,34,0.45)' },
  caixa: {
    width: '100%',
    maxWidth: 400,
    padding: 22,
    gap: 12,
    borderRadius: raio.tile,
    borderWidth: traco,
    borderColor: cor.contorno,
    backgroundColor: cor.papel,
  },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
});
