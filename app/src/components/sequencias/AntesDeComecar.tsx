import { resumoDaSequencia } from '@maluvya/content';
import type { ItemSequencia } from '@maluvya/contrato';
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { Botao, Caixa, TelaConta } from '@/components/conta/Formulario';
import { MiniaturaPose } from '@/components/sequencias/MiniaturaPose';
import { poseDoSlug } from '@/lib/catalogo';
import { rotuloDoTempo } from '@/lib/sequencias/rotulos';
import { cor, fonte, raio, tam, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const TEMPOS = [15, 30, 45, 60, 90, 120];

interface Props {
  nome: string;
  itens: ItemSequencia[];
  descanso: number | null;
  /** Postura avulsa: o tempo e os lados se escolhem aqui. */
  onItem?: (item: ItemSequencia) => void;
  onComecar: () => void;
}

/** Quem não deve fazer, ou precisa adaptar, vê isso antes de o relógio andar. */
export function AntesDeComecar({ nome, itens, descanso, onItem, onComecar }: Props) {
  const poses = useMemo(() => [...new Set(itens.map((i) => i.pose))].flatMap((s) => poseDoSlug(s) ?? []), [itens]);
  const avulso = itens[0]!;
  return (
    <TelaConta titulo={nome} apoio={resumoDaSequencia(itens, descanso, t)}>
      {onItem && (
        <View style={styles.tempo}>
          <Text style={styles.titulo} accessibilityRole="header">
            {t('Quanto tempo?')}
          </Text>
          <View style={styles.opcoes}>
            {TEMPOS.map((t) => (
              <Chip
                key={t}
                testID={`tempo-${t}`}
                rotulo={rotuloDoTempo({ pose: avulso.pose, duracao: t })}
                selecionado={avulso.duracao === t}
                onPress={() => onItem({ ...avulso, duracao: t })}
              />
            ))}
            <Chip
              testID="tempo-vazio"
              rotulo={t('Sem tempo')}
              selecionado={avulso.duracao === null}
              onPress={() => onItem({ ...avulso, duracao: null })}
            />
          </View>
          <Caixa testID="item-lados" marcada={Boolean(avulso.lados)} onAlternar={() => onItem({ ...avulso, lados: !avulso.lados })}>
            {t('Fazer dos dois lados, com esse tempo em cada um')}
          </Caixa>
        </View>
      )}
      <Botao testID="comecar" rotulo={t('Começar')} onPress={onComecar} />
      <View style={styles.cuidados}>
        <Text style={styles.titulo} accessibilityRole="header">
          {t('Antes de começar')}
        </Text>
        <Text style={styles.texto}>
          {t('Pule ou adapte a postura se algum destes for o seu caso. Pare se sentir dor, tontura ou falta de ar.')}
        </Text>
        {poses.map((p) => (
          <View key={p.slug} style={styles.linha}>
            {poses.length > 1 && <MiniaturaPose slug={p.slug} tamanho={48} />}
            <View style={styles.linhaTexto}>
              {poses.length > 1 && <Text style={styles.nome}>{p.nome}</Text>}
              {p.contraindicacoes.map((c) => (
                <Text key={c} style={styles.texto}>
                  {c}
                </Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    </TelaConta>
  );
}

const styles = criarEstilos(() => ({
  tempo: { gap: 12 },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  cuidados: { padding: 18, gap: 14, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.folha },
  texto: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.contorno },
  linha: { flexDirection: 'row', gap: 12 },
  linhaTexto: { flex: 1, gap: 2 },
  nome: { fontFamily: fonte.semi, fontSize: tam.corpo, color: cor.contorno },
}));
