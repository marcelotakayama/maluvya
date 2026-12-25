import type { Ajudou } from '@maluvya/contrato';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { useHistorico } from '@/lib/HistoricoProvider';
import { t } from '@/lib/idioma';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';

export const ROTULO_AJUDOU: Record<Ajudou, string> = { sim: 'Sim', um_pouco: 'Um pouco', nao: 'Não' };

/** Um toque, opcional. Dá para mudar de ideia enquanto o resumo está aberto. */
export function AjudouAPratica({ id }: { id: string }) {
  const { avaliar } = useHistorico();
  const [resposta, setResposta] = useState<Ajudou | null>(null);
  const [falhou, setFalhou] = useState(false);
  const responder = async (a: Ajudou) => {
    const antes = resposta;
    setResposta(a);
    setFalhou(false);
    if ((await avaliar(id, a)).ok) return;
    setResposta(antes);
    setFalhou(true);
  };
  return (
    <View style={styles.bloco} testID="ajudou" role="group" aria-label={t('Esta prática ajudou?')}>
      <Text style={styles.titulo}>{t('Esta prática ajudou?')}</Text>
      <View style={styles.opcoes}>
        {(Object.keys(ROTULO_AJUDOU) as Ajudou[]).map((a) => (
          <Chip
            key={a}
            testID={`ajudou-${a}`}
            rotulo={t(ROTULO_AJUDOU[a])}
            selecionado={resposta === a}
            onPress={() => void responder(a)}
          />
        ))}
      </View>
      <Text style={styles.dica} accessibilityLiveRegion="polite">
        {falhou
          ? t('Não foi possível guardar a resposta. Tente de novo.')
          : resposta
            ? t('Obrigado! Isso ajuda a melhorar as sequências.')
            : t('Opcional. O Maluvya vê só a soma das respostas.')}
      </Text>
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 10, alignItems: 'center' },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno, textAlign: 'center' },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  dica: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2, textAlign: 'center' },
}));
