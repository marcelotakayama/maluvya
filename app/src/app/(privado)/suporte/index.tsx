import type { ResumoChamado, RespostaChamados } from '@maluvya/contrato';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Adesivo } from '@/components/Adesivo';
import { ComRecurso } from '@/components/ComRecurso';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { Selo } from '@/components/Selo';
import { fundoDoStatus, quando, ROTULO_CATEGORIA, ROTULO_STATUS } from '@/lib/suporte/rotulos';
import { useRecurso } from '@/lib/useRecurso';
import { cor, fonte, raio, tam, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

export default function Suporte() {
  const chamados = useRecurso<RespostaChamados>('/suporte/chamados', 60_000);
  return (
    <TelaConta titulo={t('Ajuda e suporte')} apoio={t('Conte um erro, tire uma dúvida ou mande uma sugestão. A resposta aparece aqui.')}>
      <Botao testID="novo-chamado" rotulo={t('Abrir um chamado')} onPress={() => router.push('/suporte/novo')} />
      <ComRecurso recurso={chamados}>
        {(d) =>
          d.chamados.length === 0 ? (
            <Text style={styles.texto}>{t('Você ainda não abriu nenhum chamado.')}</Text>
          ) : (
            d.chamados.map((c) => <Cartao key={c.id} chamado={c} />)
          )
        }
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
      accessibilityLabel={t('Chamado {numero}, {assunto}. {situacao}.{novidade}', {
        numero: c.numero,
        assunto: c.assunto,
        situacao: t(ROTULO_STATUS[c.status]),
        novidade: c.novidade ? t(' Tem novidade.') : '',
      })}
    >
      <View style={styles.selos}>
        <Selo testID="chamado-status" rotulo={t(ROTULO_STATUS[c.status])} fundo={fundoDoStatus(c.status)} />
        {c.novidade && <Selo testID="chamado-novidade" rotulo={t('Novidade')} fundo={cor.bochecha} />}
      </View>
      <Text style={styles.assunto} numberOfLines={2}>
        {c.assunto}
      </Text>
      <Text style={styles.detalhe}>{`#${c.numero} · ${t(ROTULO_CATEGORIA[c.categoria])} · ${quando(c.atualizadoEm)}`}</Text>
    </Adesivo>
  );
}

const styles = criarEstilos(() => ({
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
  cartao: { padding: 16, gap: 6 },
  selos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  assunto: { fontFamily: fonte.semi, fontSize: tam.corpo, lineHeight: 24, color: cor.contorno },
  detalhe: { fontFamily: fonte.texto, fontSize: tam.mini, color: cor.tinta2 },
}));
