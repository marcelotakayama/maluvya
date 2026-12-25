import { calendarioDoMes, mesDe, outroMes } from '@maluvya/content';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { IconeSeguir, IconeVoltar } from '@/components/Icones';
import { letrasDosDias } from '@/components/historico/Semana';
import { alvo, cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/** Um mês por vez, com os dias praticados marcados. */
export function Calendario({ dias, hoje }: { dias: readonly string[]; hoje: string }) {
  const atual = mesDe(hoje);
  const [mes, setMes] = useState(atual);
  const semanas = calendarioDoMes(mes, dias, hoje);
  const nome = t('{mes} de {ano}', { mes: t(MESES[mes.mes - 1]!), ano: mes.ano });
  const praticados = semanas.flat().filter((d) => d?.praticou).length;
  const noMesAtual = mes.ano === atual.ano && mes.mes === atual.mes;
  return (
    <View style={styles.cartao}>
      <View style={styles.topo}>
        <Pressable
          testID="mes-anterior"
          onPress={() => setMes(outroMes(mes, -1))}
          style={styles.seta}
          accessibilityRole="button"
          accessibilityLabel={t('Mês anterior')}
        >
          <IconeVoltar />
        </Pressable>
        <View style={{ alignItems: 'center' }} accessibilityLiveRegion="polite">
          <Text testID="mes" style={styles.mes}>
            {nome}
          </Text>
          <Text testID="dias-no-mes" style={styles.resumo}>
            {praticados === 1 ? t('1 dia com prática') : t('{n} dias com prática', { n: praticados })}
          </Text>
        </View>
        <Pressable
          testID="mes-seguinte"
          onPress={() => setMes(outroMes(mes, 1))}
          disabled={noMesAtual}
          style={[styles.seta, noMesAtual && { opacity: 0 }]}
          accessibilityRole="button"
          accessibilityLabel={t('Próximo mês')}
          aria-disabled={noMesAtual}
        >
          <IconeSeguir tamanho={24} />
        </Pressable>
      </View>
      <View style={styles.semana} aria-hidden>
        {letrasDosDias().map((l, i) => (
          <Text key={i} style={[styles.casa, styles.letra]}>
            {l}
          </Text>
        ))}
      </View>
      {semanas.map((s, i) => (
        <View key={i} style={styles.semana}>
          {s.map((d, j) => (
            <View key={j} style={styles.casa}>
              {d && (
                <View style={[styles.dia, d.praticou && styles.praticou, d.hoje && styles.hoje]}>
                  <Text
                    style={styles.numero}
                    accessibilityLabel={`${Number(d.dia.slice(8))}${d.praticou ? t(', praticou') : ''}${d.hoje ? t(', hoje') : ''}`}
                  >
                    {Number(d.dia.slice(8))}
                  </Text>
                </View>
              )}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = criarEstilos(() => ({
  cartao: { padding: 12, gap: 6, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.folha },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seta: { width: alvo, height: alvo, alignItems: 'center', justifyContent: 'center' },
  mes: { fontFamily: fonte.nome, fontSize: tam.corpo, color: cor.contorno },
  resumo: { fontFamily: fonte.texto, fontSize: tam.mini, color: cor.tinta2 },
  semana: { flexDirection: 'row' },
  casa: { flex: 1, alignItems: 'center', textAlign: 'center' },
  letra: { fontFamily: fonte.semi, fontSize: tam.mini, color: cor.tinta2 },
  dia: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: traco,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  praticou: { backgroundColor: cor.regata },
  hoje: { borderColor: cor.borda },
  numero: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
}));
