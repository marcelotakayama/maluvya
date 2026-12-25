import { LUGARES, OBJETIVO_KEYS, OBJETIVOS, TEMPOS_DE_PRATICA, type Lugar } from '@maluvya/content';
import type { PedidoPreferencias, Preferencias } from '@maluvya/contrato';
import { Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { chavesDe } from '@/lib/suporte/rotulos';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';
import { t } from '@/lib/idioma';

export type Pergunta = 'objetivos' | 'lugar' | 'tempo';
export const PERGUNTAS: readonly Pergunta[] = ['objetivos', 'lugar', 'tempo'];

const TITULO: Record<Pergunta, string> = {
  objetivos: 'O que você procura?',
  lugar: 'Onde você costuma praticar?',
  tempo: 'Quanto tempo você tem?',
};

/** Uma das perguntas que ajustam o início. Tocar de novo na resposta desfaz. */
export function Responder({
  pergunta,
  respostas: r,
  onMudar,
}: {
  pergunta: Pergunta;
  respostas: Preferencias;
  onMudar: (p: PedidoPreferencias) => void;
}) {
  const escolhidos = r.objetivos ?? [];
  return (
    <View style={styles.bloco}>
      <Text style={styles.titulo} accessibilityRole="header">
        {t(TITULO[pergunta])}
      </Text>
      <View style={styles.opcoes}>
        {pergunta === 'objetivos' &&
          OBJETIVO_KEYS.map((o) => (
            <Chip
              key={o}
              testID={`objetivo-${o}`}
              rotulo={t(OBJETIVOS[o].rotulo)}
              selecionado={escolhidos.includes(o)}
              onPress={() => onMudar({ objetivos: escolhidos.includes(o) ? escolhidos.filter((x) => x !== o) : [...escolhidos, o] })}
            />
          ))}
        {pergunta === 'lugar' &&
          chavesDe<Lugar>(LUGARES).map((l) => (
            <Chip
              key={l}
              testID={`lugar-${l}`}
              rotulo={t(LUGARES[l])}
              selecionado={r.lugar === l}
              onPress={() => onMudar({ lugar: r.lugar === l ? null : l })}
            />
          ))}
        {pergunta === 'tempo' &&
          TEMPOS_DE_PRATICA.map((n) => (
            <Chip
              key={n}
              testID={`minutos-${n}`}
              rotulo={t('Até {n} min', { n })}
              selecionado={r.tempo === n}
              onPress={() => onMudar({ tempo: r.tempo === n ? null : n })}
            />
          ))}
      </View>
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 12 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
}));
