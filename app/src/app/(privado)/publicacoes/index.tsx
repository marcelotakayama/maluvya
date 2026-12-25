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
import { t } from '@/lib/idioma';

const editar = (id?: string) => router.push({ pathname: '/publicacoes/editar', params: id ? { id } : {} });

export default function MinhasPublicacoes() {
  const { estado } = useConta();
  const admin = estado.status === 'logado' && estado.perfil?.papel === 'admin';
  return (
    <TelaConta
      titulo={admin ? t('Publicações do Maluvya') : t('Minhas publicações')}
      apoio={
        admin
          ? t('O que você publicar aqui entra no ar na hora, em nome do Maluvya.')
          : t('Cada sequência passa pela aprovação do Maluvya antes de aparecer para todos, com o seu nome.')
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
            <Botao testID="nova-publicacao" rotulo={t('Criar publicação')} onPress={() => editar()} />
            {publicacoes.length === 0 && (
              <Text style={styles.texto}>
                {t('Você ainda não publicou nada. Também dá para publicar uma sequência sua, pela tela dela.')}
              </Text>
            )}
            {publicacoes.map((p) => (
              <View key={p.id} style={styles.item}>
                <CartaoSequencia
                  testID="cartao-publicacao"
                  sequencia={p}
                  detalhe={p.autor ? undefined : t('Por Maluvya')}
                  topo={<SelosPublicacao publicacao={p} />}
                  abrir={() => editar(p.id)}
                />
                {p.mensagem ? <Aviso tipo="info" texto={t('Mensagem do Maluvya: {mensagem}', { mensagem: p.mensagem })} /> : null}
                <View style={styles.acoes}>
                  <Link
                    testID="editar-publicacao"
                    rotulo={p.status === 'rejeitada' || p.status === 'retirada' ? t('Ajustar e enviar de novo') : t('Editar')}
                    onPress={() => editar(p.id)}
                  />
                  <Link testID="excluir-publicacao" rotulo={t('Excluir')} onPress={() => setExcluindo(p)} />
                </View>
              </View>
            ))}
          </>
        )}
      </ComRecurso>
      {excluindo && (
        <Dialogo
          titulo={t('Excluir esta publicação?')}
          texto={t('"{nome}" sai do ar e é apagada. Quem já salvou uma cópia continua com ela.', { nome: excluindo.nome })}
          ficar={t('Manter')}
          onFicar={() => setExcluindo(null)}
          seguir={t('Excluir')}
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
