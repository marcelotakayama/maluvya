import { formatarDuracao, resumoDaSequencia } from '@maluvya/content';
import type { Sequencia } from '@maluvya/contrato';
import { router, useLocalSearchParams } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Botao, Link } from '@/components/conta/Formulario';
import { IconeVoltar } from '@/components/Icones';
import { Dialogo } from '@/components/sequencias/Dialogo';
import { ListaItens } from '@/components/sequencias/ListaItens';
import { ComSequencia, irParaSequencias } from '@/components/sequencias/TelaSequencia';
import { LinkDaSequencia } from '@/components/sequencias/LinkDaSequencia';
import { VerLembrete } from '@/components/sequencias/VerLembrete';
import { usePapel } from '@/lib/conta/usePapel';
import { useSequencias } from '@/lib/sequencias/SequenciasProvider';
import { useEnvio } from '@/lib/conta/useEnvio';
import { alvo, cor, fonte, tam, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

export default function VerSequencia() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ComSequencia id={id}>{(s) => <Detalhe sequencia={s} />}</ComSequencia>;
}

function Detalhe({ sequencia: s }: { sequencia: Sequencia }) {
  const insets = useSafeAreaInsets();
  const { excluir } = useSequencias();
  const { ensina } = usePapel();
  const { aviso, ocupado, enviar } = useEnvio();
  const [confirmar, setConfirmar] = useState(false);

  async function apagar() {
    if (await enviar(() => excluir(s.id))) irParaSequencias();
  }

  return (
    <View style={styles.tela}>
      <Head>
        <title>{`${s.nome} · Maluvya`}</title>
      </Head>
      <ScrollView contentContainerStyle={[styles.coluna, { paddingTop: insets.top + 8, paddingBottom: 32 }]}>
        <View style={styles.topo}>
          <Pressable
            testID="voltar"
            onPress={irParaSequencias}
            style={styles.voltar}
            accessibilityRole="button"
            accessibilityLabel={t('Voltar para suas sequências')}
          >
            <IconeVoltar />
          </Pressable>
          <Link testID="editar" rotulo={t('Editar')} onPress={() => router.push({ pathname: '/sequencia/editar', params: { id: s.id } })} />
        </View>
        <Text testID="nome-sequencia" style={styles.titulo} accessibilityRole="header">
          {s.nome}
        </Text>
        <Text style={styles.resumo}>
          {resumoDaSequencia(s.itens, s.descanso, t)}
          {s.descanso !== null && s.itens.length > 1 ? t(' · descanso de {tempo}', { tempo: formatarDuracao(s.descanso) }) : ''}
        </Text>
        <ListaItens itens={s.itens} />
        <LinkDaSequencia sequencia={s} />
        <VerLembrete alvo={{ tipo: 'sequencia', id: s.id }} />
        {ensina && (
          <Link
            testID="publicar"
            rotulo={t('Publicar para todos')}
            onPress={() => router.push({ pathname: '/publicacoes/editar', params: { de: s.id } })}
          />
        )}
        <Link testID="excluir" rotulo={t('Excluir sequência')} onPress={() => setConfirmar(true)} />
      </ScrollView>
      <View style={[styles.rodape, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.rodapeColuna}>
          <Botao
            testID="iniciar"
            rotulo={t('Iniciar')}
            onPress={() => router.push({ pathname: '/sequencia/praticar', params: { id: s.id } })}
          />
        </View>
      </View>
      {confirmar && (
        <Dialogo
          titulo={t('Excluir esta sequência?')}
          texto={t('"{nome}" será apagada. Não dá para desfazer.', { nome: s.nome })}
          ficar={t('Manter')}
          onFicar={() => setConfirmar(false)}
          seguir={t('Excluir')}
          onSeguir={apagar}
          ocupado={ocupado}
          erro={aviso}
        />
      )}
    </View>
  );
}

const styles = criarEstilos(() => ({
  tela: { flex: 1, backgroundColor: cor.papel },
  coluna: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20 },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  voltar: { width: alvo, height: alvo, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontFamily: fonte.nome, fontSize: tam.display, lineHeight: 42, color: cor.contorno, marginTop: 8 },
  resumo: { fontFamily: fonte.semi, fontSize: tam.corpo, color: cor.tinta2, marginTop: 4 },
  rodape: { paddingTop: 8, borderTopWidth: traco, borderTopColor: cor.borda, backgroundColor: cor.folha },
  rodapeColuna: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20 },
}));
