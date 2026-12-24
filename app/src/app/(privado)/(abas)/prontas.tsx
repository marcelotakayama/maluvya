import { filtrarProntas, REGIAO_KEYS, REGIOES, regioesEmDestaque, type Regiao } from '@maluvya/content';
import type { Pronta, RespostaPublicacoes } from '@maluvya/contrato';
import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip } from '@/components/Chip';
import { ComRecurso } from '@/components/ComRecurso';
import { Aviso, Botao, Campo } from '@/components/conta/Formulario';
import { CartaoSequencia } from '@/components/sequencias/CartaoSequencia';
import { poseDoSlug } from '@/lib/catalogo';
import { useConta } from '@/lib/conta/ContaProvider';
import { useProntas } from '@/lib/sequencias/ProntasProvider';
import { useRecurso } from '@/lib/useRecurso';
import { cor, fonte, tam } from '@/theme/tokens';

export default function Prontas() {
  const insets = useSafeAreaInsets();
  const { estado } = useConta();
  const prontas = useProntas();
  const professor = estado.status === 'logado' && (estado.perfil?.papel ?? 'aluno') !== 'aluno';
  return (
    <>
      <Head>
        <title>Sequências prontas · Maluvya</title>
      </Head>
      <ScrollView
        style={styles.tela}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.coluna, { paddingTop: insets.top + 20 }]}
      >
        <Text style={styles.titulo} accessibilityRole="header">
          Sequências prontas
        </Text>
        <Text style={styles.texto}>Escolha uma, veja as posturas e comece.</Text>
        {professor && <Publicar />}
        <ComRecurso recurso={prontas}>{(d) => <Lista prontas={d.prontas} />}</ComRecurso>
      </ScrollView>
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
        As primeiras sequências estão sendo preparadas. Volte em breve.
      </Text>
    );
  return (
    <>
      <Campo
        testID="busca-prontas"
        rotulo="Buscar"
        value={texto}
        onChangeText={setTexto}
        placeholder="Ex.: cadeira, posterior de coxa"
        autoCorrect={false}
        returnKeyType="search"
      />
      {regioes.length > 1 && (
        <View style={styles.chips}>
          {regioes.map((r) => (
            <Chip
              key={r}
              testID={`regiao-${r}`}
              rotulo={REGIOES[r]}
              selecionado={ativa === r}
              onPress={() => setRegiao(ativa === r ? null : r)}
            />
          ))}
        </View>
      )}
      {achadas.length === 0 && (
        <>
          <Text style={styles.texto}>Nenhuma sequência com esse filtro.</Text>
          <Botao
            secundario
            rotulo="Limpar a busca"
            onPress={() => {
              setTexto('');
              setRegiao(null);
            }}
          />
        </>
      )}
      {achadas.map((s) => (
        <CartaoSequencia
          key={s.id}
          testID="cartao-pronta"
          sequencia={s}
          detalhe={`Por ${s.autor ?? 'Maluvya'}`}
          abrir={() => router.push({ pathname: '/pronta', params: { id: s.id } })}
          iniciar={() => router.push({ pathname: '/sequencia/praticar', params: { pronta: s.id } })}
        />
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
          texto={ajustar === 1 ? 'Uma publicação sua precisa de ajustes.' : `${ajustar} publicações suas precisam de ajustes.`}
        />
      )}
      <Botao
        testID="minhas-publicacoes"
        secundario
        rotulo="Publicar e ver minhas publicações"
        onPress={() => router.push('/publicacoes')}
      />
    </>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.papel },
  coluna: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 40, gap: 18 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.display, lineHeight: 42, color: cor.contorno },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
