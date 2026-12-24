import type { ResumoChamado, RespostaChamados } from '@maluvya/contrato';
import { router } from 'expo-router';
import Head from 'expo-router/head';
import { StyleSheet, Text, View } from 'react-native';
import { Adesivo } from '@/components/Adesivo';
import { ComRecurso } from '@/components/ComRecurso';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { Selo } from '@/components/Selo';
import { FUNDO_STATUS, quando, ROTULO_CATEGORIA, ROTULO_STATUS } from '@/lib/suporte/rotulos';
import { useRecurso } from '@/lib/useRecurso';
import { cor, fonte, raio, tam } from '@/theme/tokens';

export default function Suporte() {
  const chamados = useRecurso<RespostaChamados>('/suporte/chamados', 60_000);
  return (
    <TelaConta titulo="Ajuda e suporte" apoio="Conte um erro, tire uma dúvida ou mande uma sugestão. A resposta aparece aqui.">
      <Head>
        <title>Ajuda e suporte · Maluvya</title>
      </Head>
      <Botao testID="novo-chamado" rotulo="Abrir um chamado" onPress={() => router.push('/suporte/novo')} />
      <ComRecurso recurso={chamados}>
        {(d) => (d.chamados.length === 0 ? <Text style={styles.texto}>Você ainda não abriu nenhum chamado.</Text> : d.chamados.map((c) => <Cartao key={c.id} chamado={c} />))}
      </ComRecurso>
    </TelaConta>
  );
}

function Cartao({ chamado: c }: { chamado: ResumoChamado }) {
  return (
    <Adesivo
      testID="cartao-chamado"
      raio={raio.bloco}
      face={styles.cartao}
      onPress={() => router.push({ pathname: '/suporte/chamado', params: { id: c.id } })}
      accessibilityLabel={`Chamado ${c.numero}, ${c.assunto}. ${ROTULO_STATUS[c.status]}.${c.novidade ? ' Tem novidade.' : ''}`}
    >
      <View style={styles.selos}>
        <Selo testID="chamado-status" rotulo={ROTULO_STATUS[c.status]} fundo={FUNDO_STATUS[c.status]} />
        {c.novidade && <Selo testID="chamado-novidade" rotulo="Novidade" fundo={cor.bochecha} />}
      </View>
      <Text style={styles.assunto} numberOfLines={2}>
        {c.assunto}
      </Text>
      <Text style={styles.detalhe}>{`#${c.numero} · ${ROTULO_CATEGORIA[c.categoria]} · ${quando(c.atualizadoEm)}`}</Text>
    </Adesivo>
  );
}

const styles = StyleSheet.create({
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
  cartao: { padding: 16, gap: 6 },
  selos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  assunto: { fontFamily: fonte.semi, fontSize: tam.corpo, lineHeight: 24, color: cor.contorno },
  detalhe: { fontFamily: fonte.texto, fontSize: tam.mini, color: cor.tinta2 },
});
