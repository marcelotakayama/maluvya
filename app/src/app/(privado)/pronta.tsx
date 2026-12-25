import { formatarDuracao, resumoDaSequencia } from '@maluvya/content';
import type { Pronta } from '@maluvya/contrato';
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { BotaoFavorito } from '@/components/BotaoFavorito';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { Autor } from '@/components/sequencias/Autor';
import { ComPronta } from '@/components/sequencias/ComPronta';
import { ListaItens } from '@/components/sequencias/ListaItens';
import { SalvarCopia } from '@/components/sequencias/SalvarCopia';
import { VerLembrete } from '@/components/sequencias/VerLembrete';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';
import { t } from '@/lib/idioma';

export default function VerPronta() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ComPronta id={id}>{(s) => <Detalhe key={s.id} pronta={s} />}</ComPronta>;
}

function Detalhe({ pronta: s }: { pronta: Pronta }) {
  return (
    <TelaConta titulo={s.nome} apoio={s.descricao} acao={<BotaoFavorito tipo="pronta" id={s.id} nome={s.nome} />}>
      <View>
        <Text testID="pronta-resumo" style={styles.resumo}>
          {resumoDaSequencia(s.itens, s.descanso, t)}
          {s.descanso !== null && s.itens.length > 1 ? t(' · descanso de {tempo}', { tempo: formatarDuracao(s.descanso) }) : ''}
        </Text>
        <Autor nome={s.autor} perfil={s.autorPerfil} />
      </View>
      <Botao
        testID="iniciar"
        rotulo={t('Iniciar')}
        onPress={() => router.push({ pathname: '/sequencia/praticar', params: { pronta: s.id } })}
      />
      <SalvarCopia sequencia={s} />
      <VerLembrete alvo={{ tipo: 'pronta', id: s.id }} />
      <ListaItens itens={s.itens} />
    </TelaConta>
  );
}

const styles = criarEstilos(() => ({
  resumo: { fontFamily: fonte.semi, fontSize: tam.corpo, lineHeight: 24, color: cor.tinta2 },
}));
