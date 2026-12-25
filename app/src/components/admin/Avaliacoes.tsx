import type { Ajudou, RespostaAvaliacoes } from '@maluvya/contrato';
import { Text, View } from 'react-native';
import { ComRecurso } from '@/components/ComRecurso';
import { cartao } from '@/components/admin/cartao';
import { ROTULO_AJUDOU } from '@/components/historico/AjudouAPratica';
import { poseDoSlug } from '@/lib/catalogo';
import { t } from '@/lib/idioma';
import { useRecurso } from '@/lib/useRecurso';
import { cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';

const RESPOSTAS = Object.keys(ROTULO_AJUDOU) as Ajudou[];
type Soma = Record<Ajudou, number>;

/** "Esta prática ajudou?": só somas, sem dizer quem respondeu. */
export function Avaliacoes() {
  const recurso = useRecurso<RespostaAvaliacoes>('/admin/avaliacoes');
  return (
    <ComRecurso recurso={recurso}>
      {(d) =>
        d.sim + d.um_pouco + d.nao === 0 ? (
          <Text testID="sem-avaliacoes" style={styles.texto}>
            {t('Ninguém respondeu nos últimos 90 dias.')}
          </Text>
        ) : (
          <View testID="avaliacoes" style={styles.lista}>
            <Linha nome={t('Todas as práticas')} soma={d} />
            {d.itens.map((i) => (
              <Linha key={`${i.tipo}-${i.alvo}`} nome={i.nome ?? poseDoSlug(i.alvo)?.nome ?? i.alvo} soma={i} />
            ))}
            <Text style={styles.texto}>{t('Últimos 90 dias. Uma postura ou sequência só aparece depois que 3 pessoas respondem.')}</Text>
          </View>
        )
      }
    </ComRecurso>
  );
}

function Linha({ nome, soma }: { nome: string; soma: Soma }) {
  const numeros = RESPOSTAS.map((r) => `${t(ROTULO_AJUDOU[r])}: ${soma[r]}`).join(' · ');
  const fundo: Record<Ajudou, string> = {
    sim: cor.regata,
    um_pouco: cor.pele,
    nao: cor.bochecha,
  };
  return (
    <View style={[cartao(), styles.linha]}>
      <Text style={styles.nome}>{nome}</Text>
      <View style={styles.barra} aria-hidden>
        {RESPOSTAS.filter((r) => soma[r] > 0).map((r) => (
          <View key={r} style={{ flex: soma[r], backgroundColor: fundo[r] }} />
        ))}
      </View>
      <Text style={styles.texto}>{numeros}</Text>
    </View>
  );
}

const styles = criarEstilos(() => ({
  lista: { gap: 14 },
  linha: { padding: 14, gap: 8 },
  nome: { fontFamily: fonte.semi, fontSize: tam.corpo, color: cor.contorno },
  texto: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2 },
  barra: {
    flexDirection: 'row',
    height: 16,
    borderRadius: raio.chip,
    borderWidth: traco,
    borderColor: cor.borda,
    overflow: 'hidden',
    gap: 2,
  },
}));
