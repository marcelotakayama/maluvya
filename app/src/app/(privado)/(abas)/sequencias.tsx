import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Botao } from '@/components/conta/Formulario';
import { CartaoSequencia } from '@/components/sequencias/CartaoSequencia';
import { MiniaturaPose } from '@/components/sequencias/MiniaturaPose';
import { useSequencias } from '@/lib/sequencias/SequenciasProvider';
import { cor, fonte, tam } from '@/theme/tokens';

const NOVA = () => router.push('/sequencia/editar');

export default function Sequencias() {
  const insets = useSafeAreaInsets();
  const { estado } = useSequencias();
  return (
    <>
      <Head>
        <title>Suas sequências · Maluvya</title>
      </Head>
      <ScrollView style={styles.tela} contentContainerStyle={[styles.coluna, { paddingTop: insets.top + 20 }]}>
        <Text style={styles.titulo} accessibilityRole="header">
          Suas sequências
        </Text>
        {estado.status === 'carregando' ? (
          <ActivityIndicator size="large" color={cor.contorno} style={styles.espera} accessibilityLabel="Carregando" />
        ) : estado.status === 'erro' ? (
          <Erro />
        ) : estado.lista.length === 0 ? (
          <Vazio />
        ) : (
          <>
            <Botao testID="nova-sequencia" rotulo="Criar sequência" onPress={NOVA} />
            {estado.lista.map((s) => (
              <CartaoSequencia
                key={s.id}
                testID="cartao-sequencia"
                sequencia={s}
                abrir={() => router.push({ pathname: '/sequencia', params: { id: s.id } })}
                iniciar={() => router.push({ pathname: '/sequencia/praticar', params: { id: s.id } })}
              />
            ))}
          </>
        )}
      </ScrollView>
    </>
  );
}

function Vazio() {
  return (
    <View style={styles.vazio}>
      <View style={styles.miniaturas}>
        {['gato', 'cachorro-olhando-para-baixo', 'arco'].map((p) => (
          <MiniaturaPose key={p} slug={p} tamanho={84} />
        ))}
      </View>
      <Text style={styles.vazioTitulo}>Monte seu próprio treino</Text>
      <Text style={styles.texto}>
        Junte posturas na ordem que quiser, para depois da academia, para acordar ou para dormir. Depois é só abrir e iniciar.
      </Text>
      <Botao testID="nova-sequencia" rotulo="Criar minha primeira sequência" onPress={NOVA} />
    </View>
  );
}

function Erro() {
  const { recarregar } = useSequencias();
  const [ocupado, setOcupado] = useState(false);
  return (
    <View style={styles.vazio}>
      <Text style={styles.texto}>Não foi possível carregar suas sequências. Confira a internet e tente de novo.</Text>
      <Botao
        testID="tentar-de-novo"
        rotulo="Tentar de novo"
        ocupado={ocupado}
        onPress={async () => {
          setOcupado(true);
          await recarregar();
          setOcupado(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.papel },
  coluna: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 40, gap: 18 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.display, lineHeight: 42, color: cor.contorno },
  espera: { marginTop: 48 },
  miniaturas: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  vazio: { alignItems: 'center', gap: 14, paddingTop: 24 },
  vazioTitulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno, textAlign: 'center', marginTop: 8 },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2, textAlign: 'center' },
});
