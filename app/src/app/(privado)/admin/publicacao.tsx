import { formatarDuracao, resumoDaSequencia } from '@maluvya/content';
import type { Publicacao, RespostaPublicacao, RespostaPublicacoes } from '@maluvya/contrato';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { ComRecurso } from '@/components/ComRecurso';
import { Aviso, Botao, CampoTexto } from '@/components/conta/Formulario';
import { ListaItens } from '@/components/sequencias/ListaItens';
import { SelosPublicacao } from '@/components/sequencias/StatusPublicacao';
import { TelaAdmin } from '@/components/TelaAdmin';
import { useAcao, useRecurso } from '@/lib/useRecurso';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

export default function RevisarPublicacao() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <TelaAdmin titulo={t('Revisar sequência')}>{() => <Carregar id={id} />}</TelaAdmin>;
}

function Carregar({ id }: { id: string | undefined }) {
  const recurso = useRecurso<RespostaPublicacoes>('/admin/publicacoes');
  return (
    <ComRecurso recurso={recurso}>
      {({ publicacoes }) => {
        const p = publicacoes.find((x) => x.id === id);
        // A versão na chave: se o professor mandar outra, o texto da decisão anterior não fica.
        return p ? (
          <Revisao key={`${p.id}-${p.versao}`} publicacao={p} recarregar={recurso.recarregar} />
        ) : (
          <Text style={styles.texto}>{t('Esta publicação foi excluída.')}</Text>
        );
      }}
    </ComRecurso>
  );
}

function Revisao({ publicacao: p, recarregar }: { publicacao: Publicacao; recarregar: () => Promise<void> }) {
  const { erros, aviso, ocupado, mandar, limparErro } = useAcao();
  const [mensagem, setMensagem] = useState('');
  const analise = p.status === 'em_analise';

  async function agir(rota: '/admin/publicacoes/decidir' | '/admin/publicacoes/retirar', corpo: Record<string, unknown>) {
    if (await mandar<RespostaPublicacao>(rota, { id: p.id, mensagem, ...corpo })) router.dismissTo('/admin/publicacoes');
    else await recarregar();
  }

  return (
    <>
      <SelosPublicacao publicacao={p} />
      <Text testID="revisao-nome" style={styles.nome} accessibilityRole="header">
        {p.nome}
      </Text>
      <Text style={styles.texto}>{p.descricao}</Text>
      <Text style={styles.resumo}>
        {t('Por {autor} · {resumo}', { autor: p.autor ?? 'Maluvya', resumo: resumoDaSequencia(p.itens, p.descanso, t) })}
        {p.descanso !== null && p.itens.length > 1 ? t(' · descanso de {tempo}', { tempo: formatarDuracao(p.descanso) }) : ''}
      </Text>
      <ListaItens itens={p.itens} />
      {p.mensagem ? <Aviso tipo="info" texto={t('Mensagem enviada: {mensagem}', { mensagem: p.mensagem })} /> : null}
      {(analise || p.noAr) && (
        <CampoTexto
          testID="mensagem-revisao"
          rotulo={p.autor ? t('Mensagem para {autor}', { autor: p.autor }) : t('Motivo')}
          dica={analise ? t('Obrigatória para rejeitar.') : t('Obrigatória para tirar do ar.')}
          value={mensagem}
          onChangeText={(t) => {
            setMensagem(t);
            limparErro('mensagem');
          }}
          erro={erros.mensagem}
          maxLength={1000}
        />
      )}
      {aviso ? <Aviso texto={aviso} /> : null}
      {analise && (
        <>
          <Botao
            testID="aprovar"
            rotulo={t('Aprovar e publicar')}
            ocupado={ocupado}
            onPress={() => agir('/admin/publicacoes/decidir', { versao: p.versao, aprovar: true })}
          />
          <Botao
            testID="rejeitar"
            secundario
            rotulo={t('Rejeitar com a mensagem')}
            ocupado={ocupado}
            onPress={() => agir('/admin/publicacoes/decidir', { versao: p.versao, aprovar: false })}
          />
        </>
      )}
      {p.noAr && (
        <Botao
          testID="retirar"
          secundario
          rotulo={analise ? t('Tirar do ar a versão anterior') : t('Tirar do ar')}
          ocupado={ocupado}
          onPress={() => agir('/admin/publicacoes/retirar', {})}
        />
      )}
    </>
  );
}

const styles = criarEstilos(() => ({
  nome: { fontFamily: fonte.nome, fontSize: tam.titulo, lineHeight: 34, color: cor.contorno },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.contorno },
  resumo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.tinta2 },
}));
