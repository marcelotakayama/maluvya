import type { RespostaChamado } from '@maluvya/contrato';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { ComRecurso } from '@/components/ComRecurso';
import { Aviso, Botao, CampoTexto, TelaConta } from '@/components/conta/Formulario';
import { Selo } from '@/components/Selo';
import { Conversa } from '@/components/suporte/Conversa';
import { EscolherAnexos } from '@/components/suporte/EscolherAnexos';
import { novoId } from '@/lib/novoId';
import { fundoDoStatus, quando, ROTULO_CATEGORIA, ROTULO_STATUS } from '@/lib/suporte/rotulos';
import { useAnexos } from '@/lib/suporte/useAnexos';
import { useAcao, useRecurso } from '@/lib/useRecurso';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** A cada 5 minutos, para trazer resposta nova e renovar os links dos anexos (valem 10). */
const ATUALIZAR = 5 * 60_000;

export default function MeuChamado() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  const recurso = useRecurso<RespostaChamado>(`/suporte/chamado?id=${encodeURIComponent(id)}`, ATUALIZAR);
  const c = recurso.dados?.chamado;
  return (
    <TelaConta pagina={t('Chamado')} titulo={c?.assunto ?? t('Chamado')}>
      <ComRecurso recurso={recurso}>{({ chamado }) => <Detalhe chamado={chamado} definir={recurso.definir} />}</ComRecurso>
    </TelaConta>
  );
}

function Detalhe({ chamado: c, definir }: { chamado: RespostaChamado['chamado']; definir: (r: RespostaChamado) => void }) {
  const { erros, aviso, ocupado, mandar, limparErro } = useAcao();
  const anexos = useAnexos();
  const [texto, setTexto] = useState('');
  const [proxima, setProxima] = useState(novoId);

  async function responder() {
    if (!(await mandar('/suporte/responder', { id: proxima, chamadoId: c.id, texto, anexos: anexos.ids }, definir))) return;
    setTexto('');
    setProxima(novoId());
    anexos.limpar();
  }

  return (
    <>
      <View style={styles.topo}>
        <Selo testID="status" rotulo={t(ROTULO_STATUS[c.status])} fundo={fundoDoStatus(c.status)} />
        <Text style={styles.detalhe}>
          {t('#{numero} · {tipo} · aberto em {quando}', {
            numero: c.numero,
            tipo: t(ROTULO_CATEGORIA[c.categoria]),
            quando: quando(c.criadoEm),
          })}
        </Text>
      </View>
      <Conversa mensagens={c.mensagens} eu="pessoa" />
      {c.status === 'encerrado' ? (
        <Text style={styles.detalhe}>{t('Este chamado foi encerrado. Se ainda precisar, abra outro.')}</Text>
      ) : (
        <>
          {c.status === 'resolvido' && (
            <Text style={styles.detalhe}>
              {t('Marcado como resolvido. Se não resolveu, responda abaixo que ele volta para o atendimento.')}
            </Text>
          )}
          <CampoTexto
            testID="resposta"
            rotulo={t('Sua resposta')}
            value={texto}
            onChangeText={(t) => {
              setTexto(t);
              limparErro('texto');
            }}
            erro={erros.texto}
            maxLength={4000}
          />
          <EscolherAnexos anexos={anexos} erro={erros.anexos} />
          {aviso ? <Aviso texto={aviso} /> : null}
          <Botao testID="responder" rotulo={t('Responder')} ocupado={ocupado || anexos.enviando} onPress={responder} />
          {c.status !== 'resolvido' && (
            <Botao
              testID="resolver"
              secundario
              rotulo={t('Já foi resolvido')}
              ocupado={ocupado}
              onPress={() => mandar('/suporte/resolver', { id: c.id }, definir)}
            />
          )}
        </>
      )}
    </>
  );
}

const styles = criarEstilos(() => ({
  topo: { gap: 8 },
  detalhe: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2 },
}));
