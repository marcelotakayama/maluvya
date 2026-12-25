import { IDIOMAS, NOME_DO_IDIOMA, type Idioma } from '@maluvya/content';
import { Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { useConta } from '@/lib/conta/ContaProvider';
import { escolherIdioma, idiomaAtual, t } from '@/lib/idioma';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';

/** Vale neste aparelho e, com conta, vai junto para os outros e para os e-mails. */
export function EscolherIdioma({ semTitulo }: { semTitulo?: boolean }) {
  const { estado, mudarPreferencias } = useConta();
  const escolher = (idioma: Idioma) => {
    escolherIdioma(idioma);
    if (estado.status === 'logado') void mudarPreferencias({ idioma });
  };
  return (
    <View style={[styles.bloco, semTitulo && styles.solto]} role="group" aria-label={t('Idioma')}>
      {semTitulo ? null : <Text style={styles.rotulo}>{t('Idioma')}</Text>}
      <View style={[styles.opcoes, semTitulo && { justifyContent: 'center' }]}>
        {IDIOMAS.map((i) => (
          <Chip key={i} testID={`idioma-${i}`} rotulo={NOME_DO_IDIOMA[i]} selecionado={idiomaAtual() === i} onPress={() => escolher(i)} />
        ))}
      </View>
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  solto: { paddingHorizontal: 0, marginTop: 8 },
  rotulo: { fontFamily: fonte.semi, fontSize: tam.corpo, color: cor.contorno },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
}));
