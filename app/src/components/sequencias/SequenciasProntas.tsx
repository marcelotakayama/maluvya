import { filtrarProntas, REGIAO_KEYS, REGIOES, regioesEmDestaque, type Regiao } from '@maluvya/content';
import type { Pronta, RespostaPublicacoes } from '@maluvya/contrato';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { ComRecurso } from '@/components/ComRecurso';
import { Aviso, Botao, Campo } from '@/components/conta/Formulario';
import { CartaoPronta } from '@/components/sequencias/CartaoPronta';
import { poseDoSlug } from '@/lib/catalogo';
import { usePapel } from '@/lib/conta/usePapel';
import { useProntas } from '@/lib/sequencias/ProntasProvider';
import { useRecurso } from '@/lib/useRecurso';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** As sequências do Maluvya e dos professores, para todos. */
export function SequenciasProntas() {
  const prontas = useProntas();
  const { ensina } = usePapel();
  return (
    <>
      <Text style={styles.texto}>{t('Escolha uma, veja as posturas e comece.')}</Text>
      {ensina && <Publicar />}
      <ComRecurso recurso={prontas}>{(d) => <Lista prontas={d.prontas} />}</ComRecurso>
    </>
  );
}

function Lista({ prontas }: { prontas: Pronta[] }) {
  const [texto, setTexto] = useState('');
  const [regiao, setRegiao] = useState<Regiao | null>(null);
  const regioes = useMemo(() => {
    const presentes = new Set(prontas.flatMap((s) => regioesEmDestaque(s.itens, poseDoSlug)));
    return REGIAO_KEYS.filter((r) => presentes.has(r));
  }, [prontas]);
  // A região escolhida pode sumir quando a lista atualiza.
  const ativa = regiao && regioes.includes(regiao) ? regiao : null;
  const achadas = filtrarProntas(prontas, { texto, regiao: ativa }, poseDoSlug);

  if (prontas.length === 0)
    return (
      <Text testID="prontas-vazia" style={styles.texto}>
        {t('As primeiras sequências estão sendo preparadas. Volte em breve.')}
      </Text>
    );
  return (
    <>
      <Campo
        testID="busca-prontas"
        rotulo={t('Buscar')}
        value={texto}
        onChangeText={setTexto}
        placeholder={t('Ex.: cadeira, posterior de coxa')}
        autoCorrect={false}
        returnKeyType="search"
      />
      {regioes.length > 1 && (
        <View style={styles.chips}>
          {regioes.map((r) => (
            <Chip
              key={r}
              testID={`regiao-${r}`}
              rotulo={t(REGIOES[r])}
              selecionado={ativa === r}
              onPress={() => setRegiao(ativa === r ? null : r)}
            />
          ))}
        </View>
      )}
      {achadas.length === 0 && (
        <>
          <Text style={styles.texto}>{t('Nenhuma sequência com esse filtro.')}</Text>
          <Botao
            secundario
            rotulo={t('Limpar a busca')}
            onPress={() => {
              setTexto('');
              setRegiao(null);
            }}
          />
        </>
      )}
      {achadas.map((s) => (
        <CartaoPronta key={s.id} pronta={s} />
      ))}
    </>
  );
}

/** Só para professor e admin. */
function Publicar() {
  const minhas = useRecurso<RespostaPublicacoes>('/publicacoes/minhas');
  const ajustar = minhas.dados?.publicacoes.filter((p) => p.status === 'rejeitada' || p.status === 'retirada').length ?? 0;
  return (
    <>
      {ajustar > 0 && (
        <Aviso
          tipo="info"
          texto={
            ajustar === 1 ? t('Uma publicação sua precisa de ajustes.') : t('{ajustar} publicações suas precisam de ajustes.', { ajustar })
          }
        />
      )}
      <Botao
        testID="minhas-publicacoes"
        secundario
        rotulo={t('Publicar e ver minhas publicações')}
        onPress={() => router.push('/publicacoes')}
      />
    </>
  );
}

const styles = criarEstilos(() => ({
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
}));
