import type { RespostaPublicacoes, StatusPublicacao } from '@maluvya/contrato';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { ComRecurso } from '@/components/ComRecurso';
import { CartaoSequencia } from '@/components/sequencias/CartaoSequencia';
import { ROTULO_PUBLICACAO, SelosPublicacao } from '@/components/sequencias/StatusPublicacao';
import { TelaAdmin } from '@/components/TelaAdmin';
import { chavesDe, quando } from '@/lib/suporte/rotulos';
import { useRecurso } from '@/lib/useRecurso';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';

export default function RevisarPublicacoes() {
  return (
    <TelaAdmin titulo="Sequências prontas" apoio="As enviadas por professores só aparecem para todos depois de aprovadas aqui.">
      {() => <Lista />}
    </TelaAdmin>
  );
}

function Lista() {
  const [status, setStatus] = useState<StatusPublicacao>('em_analise');
  const recurso = useRecurso<RespostaPublicacoes>(`/admin/publicacoes?status=${status}`);
  return (
    <>
      <View style={styles.chips}>
        {chavesDe(ROTULO_PUBLICACAO).map((s) => (
          <Chip key={s} testID={`filtro-${s}`} rotulo={ROTULO_PUBLICACAO[s]} selecionado={status === s} onPress={() => setStatus(s)} />
        ))}
      </View>
      <ComRecurso recurso={recurso}>
        {({ publicacoes }) => (
          <View style={[styles.lista, recurso.desatualizado && { opacity: 0.5 }]}>
            {publicacoes.length === 0 && (
              <Text style={styles.texto}>{status === 'em_analise' ? 'Nada esperando aprovação.' : 'Nenhuma sequência aqui.'}</Text>
            )}
            {publicacoes.map((p) => (
              <CartaoSequencia
                key={p.id}
                testID="cartao-revisao"
                sequencia={p}
                detalhe={`Por ${p.autor ?? 'Maluvya'} · enviada em ${quando(p.enviadaEm)}`}
                topo={<SelosPublicacao publicacao={p} />}
                abrir={() => router.push({ pathname: '/admin/publicacao', params: { id: p.id } })}
              />
            ))}
          </View>
        )}
      </ComRecurso>
    </>
  );
}

const styles = criarEstilos(() => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  lista: { gap: 18 },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
}));
