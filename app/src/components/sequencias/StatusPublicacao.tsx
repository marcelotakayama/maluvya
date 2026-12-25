import type { Publicacao, StatusPublicacao } from '@maluvya/contrato';
import { View } from 'react-native';
import { Selo } from '@/components/Selo';
import { cor, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

export const ROTULO_PUBLICACAO: Record<StatusPublicacao, string> = {
  em_analise: 'Em análise',
  publicada: 'No ar',
  rejeitada: 'Precisa de ajustes',
  retirada: 'Fora do ar',
};
const fundos = (): Record<StatusPublicacao, string> => ({
  em_analise: cor.pele,
  publicada: cor.regata,
  rejeitada: cor.bochecha,
  retirada: cor.bochecha,
});

/** Situação da última versão e, se for outra, o aviso de que há uma no ar. */
export function SelosPublicacao({ publicacao: p }: { publicacao: Publicacao }) {
  return (
    <View style={styles.linha}>
      <Selo testID="publicacao-status" rotulo={t(ROTULO_PUBLICACAO[p.status])} fundo={fundos()[p.status]} />
      {p.noAr && p.status !== 'publicada' ? <Selo rotulo={t('Versão anterior no ar')} /> : null}
    </View>
  );
}

const styles = criarEstilos(() => ({ linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 } }));
