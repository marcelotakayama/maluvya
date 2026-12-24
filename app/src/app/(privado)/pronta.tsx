import { formatarDuracao, resumoDaSequencia } from '@maluvya/content';
import type { Pronta } from '@maluvya/contrato';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { BotaoFavorito } from '@/components/BotaoFavorito';
import { Aviso, Botao, TelaConta } from '@/components/conta/Formulario';
import { ComPronta } from '@/components/sequencias/ComPronta';
import { ListaItens } from '@/components/sequencias/ListaItens';
import { useEnvio } from '@/lib/conta/useEnvio';
import { novoId } from '@/lib/novoId';
import { useSequencias } from '@/lib/sequencias/SequenciasProvider';
import { cor, fonte, tam } from '@/theme/tokens';

export default function VerPronta() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ComPronta id={id}>{(s) => <Detalhe key={s.id} pronta={s} />}</ComPronta>;
}

function Detalhe({ pronta: s }: { pronta: Pronta }) {
  const { salvar } = useSequencias();
  const { erros, aviso, ocupado, enviar } = useEnvio();
  const [copia] = useState(novoId);
  const [salva, setSalva] = useState(false);
  const erro = aviso ?? Object.values(erros)[0];
  return (
    <TelaConta titulo={s.nome} apoio={s.descricao} acao={<BotaoFavorito tipo="pronta" id={s.id} nome={s.nome} />}>
      <Text testID="pronta-resumo" style={styles.resumo}>
        {`Por ${s.autor ?? 'Maluvya'} · ${resumoDaSequencia(s.itens, s.descanso)}`}
        {s.descanso !== null && s.itens.length > 1 ? ` · descanso de ${formatarDuracao(s.descanso)}` : ''}
      </Text>
      <Botao testID="iniciar" rotulo="Iniciar" onPress={() => router.push({ pathname: '/sequencia/praticar', params: { pronta: s.id } })} />
      {erro ? <Aviso texto={erro} /> : null}
      {salva ? (
        <Botao
          testID="abrir-copia"
          secundario
          rotulo="Salva. Abrir nas minhas sequências"
          onPress={() => router.push({ pathname: '/sequencia', params: { id: copia } })}
        />
      ) : (
        <Botao
          testID="salvar-copia"
          secundario
          rotulo="Salvar nas minhas sequências"
          ocupado={ocupado}
          onPress={async () => setSalva(await enviar(() => salvar({ id: copia, nome: s.nome, itens: s.itens, descanso: s.descanso })))}
        />
      )}
      <ListaItens itens={s.itens} />
    </TelaConta>
  );
}

const styles = StyleSheet.create({
  resumo: { fontFamily: fonte.semi, fontSize: tam.corpo, lineHeight: 24, color: cor.tinta2 },
});
