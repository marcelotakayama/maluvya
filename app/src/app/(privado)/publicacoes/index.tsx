import type { Publicacao, RespostaOk, RespostaPublicacoes } from '@maluvya/contrato';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { ComRecurso } from '@/components/ComRecurso';
import { ComDuasEtapas } from '@/components/conta/ComDuasEtapas';
import { Aviso, Botao, Link, TelaConta } from '@/components/conta/Formulario';
import { CartaoSequencia } from '@/components/sequencias/CartaoSequencia';
import { Dialogo } from '@/components/sequencias/Dialogo';
import { SelosPublicacao } from '@/components/sequencias/StatusPublicacao';
import { useConta } from '@/lib/conta/ContaProvider';
import { useAcao, useRecurso } from '@/lib/useRecurso';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';

const editar = (id?: string) => router.push({ pathname: '/publicacoes/editar', params: id ? { id } : {} });

export default function MinhasPublicacoes() {
  const { estado } = useConta();
  const admin = estado.status === 'logado' && estado.perfil?.papel === 'admin';
  return (
    <TelaConta
      titulo={admin ? 'Publicações do Maluvya' : 'Minhas publicações'}
      apoio={
        admin
          ? 'O que você publicar aqui entra no ar na hora, em nome do Maluvya.'
          : 'Cada sequência passa pela aprovação do Maluvya antes de aparecer para todos, com o seu nome.'
      }
    >
      <ComDuasEtapas>{() => <Publicacoes />}</ComDuasEtapas>
    </TelaConta>
  );
}

function Publicacoes() {
  const minhas = useRecurso<RespostaPublicacoes>('/publicacoes/minhas');
  const { aviso, ocupado, mandar } = useAcao();
  const [excluindo, setExcluindo] = useState<Publicacao | null>(null);

  async function excluir(p: Publicacao) {
    if (await mandar<RespostaOk>('/publicacoes/excluir', { id: p.id })) {
      setExcluindo(null);
      await minhas.recarregar();
    }
  }

  return (
    <>
      <ComRecurso recurso={minhas}>
        {({ publicacoes }) => (
          <>
            <Botao testID="nova-publicacao" rotulo="Criar publicação" onPress={() => editar()} />
            {publicacoes.length === 0 && (
              <Text style={styles.texto}>Você ainda não publicou nada. Também dá para publicar uma sequência sua, pela tela dela.</Text>
            )}
            {publicacoes.map((p) => (
              <View key={p.id} style={styles.item}>
                <CartaoSequencia
                  testID="cartao-publicacao"
                  sequencia={p}
                  detalhe={p.autor ? undefined : 'Por Maluvya'}
                  topo={<SelosPublicacao publicacao={p} />}
                  abrir={() => editar(p.id)}
                />
                {p.mensagem ? <Aviso tipo="info" texto={`Mensagem do Maluvya: ${p.mensagem}`} /> : null}
                <View style={styles.acoes}>
                  <Link
                    testID="editar-publicacao"
                    rotulo={p.status === 'rejeitada' || p.status === 'retirada' ? 'Ajustar e enviar de novo' : 'Editar'}
                    onPress={() => editar(p.id)}
                  />
                  <Link testID="excluir-publicacao" rotulo="Excluir" onPress={() => setExcluindo(p)} />
                </View>
              </View>
            ))}
          </>
        )}
      </ComRecurso>
      {excluindo && (
        <Dialogo
          titulo="Excluir esta publicação?"
          texto={`"${excluindo.nome}" sai do ar e é apagada. Quem já salvou uma cópia continua com ela.`}
          ficar="Manter"
          onFicar={() => setExcluindo(null)}
          seguir="Excluir"
          onSeguir={() => excluir(excluindo)}
          ocupado={ocupado}
          erro={aviso}
        />
      )}
    </>
  );
}

const styles = criarEstilos(() => ({
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
  item: { gap: 10 },
  acoes: { flexDirection: 'row', gap: 24 },
}));
