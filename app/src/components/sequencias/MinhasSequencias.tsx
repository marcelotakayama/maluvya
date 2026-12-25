import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Botao } from '@/components/conta/Formulario';
import { CartaoSequencia } from '@/components/sequencias/CartaoSequencia';
import { MiniaturaPose } from '@/components/sequencias/MiniaturaPose';
import { useSequencias } from '@/lib/sequencias/SequenciasProvider';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const NOVA = () => router.push('/sequencia/editar');

/** As sequências que a pessoa montou ou salvou. */
export function MinhasSequencias() {
  const { estado } = useSequencias();
  if (estado.status === 'carregando')
    return <ActivityIndicator size="large" color={cor.contorno} style={styles.espera} accessibilityLabel={t('Carregando')} />;
  if (estado.status === 'erro') return <Erro />;
  if (estado.lista.length === 0) return <Vazio />;
  return (
    <>
      <Botao testID="nova-sequencia" rotulo={t('Criar sequência')} onPress={NOVA} />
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
      <Text style={styles.vazioTitulo}>{t('Monte seu próprio treino')}</Text>
      <Text style={styles.texto}>
        {t('Junte posturas na ordem que quiser, para depois da academia, para acordar ou para dormir. Depois é só abrir e iniciar.')}
      </Text>
      <Botao testID="nova-sequencia" rotulo={t('Criar minha primeira sequência')} onPress={NOVA} />
    </View>
  );
}

function Erro() {
  const { recarregar } = useSequencias();
  const [ocupado, setOcupado] = useState(false);
  return (
    <View style={styles.vazio}>
      <Text style={styles.texto}>{t('Não foi possível carregar suas sequências. Confira a internet e tente de novo.')}</Text>
      <Botao
        testID="tentar-de-novo"
        rotulo={t('Tentar de novo')}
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

const styles = criarEstilos(() => ({
  espera: { marginTop: 48 },
  miniaturas: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  vazio: { alignItems: 'center', gap: 14, paddingTop: 24 },
  vazioTitulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno, textAlign: 'center', marginTop: 8 },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2, textAlign: 'center' },
}));
