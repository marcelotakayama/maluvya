import { diaDe, formatarDuracao } from '@maluvya/content';
import type { Pratica, RespostaPraticas } from '@maluvya/contrato';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ComRecurso } from '@/components/ComRecurso';
import { Aviso, Link, TelaConta } from '@/components/conta/Formulario';
import { Calendario } from '@/components/historico/Calendario';
import { LigarHistorico } from '@/components/historico/LigarHistorico';
import { Semana } from '@/components/historico/Semana';
import { IconeFechar } from '@/components/Icones';
import { Dialogo } from '@/components/sequencias/Dialogo';
import { useConta } from '@/lib/conta/ContaProvider';
import { useEnvio } from '@/lib/conta/useEnvio';
import { useHistorico } from '@/lib/HistoricoProvider';
import { telaDePraticar } from '@/lib/sequencias/abrirPratica';
import { useRecarregarAoFocar } from '@/lib/useRecurso';
import { alvo, cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';
import { localeDaTela, t } from '@/lib/idioma';

export default function TelaHistorico() {
  const { ligado, recurso } = useHistorico();
  useRecarregarAoFocar(recurso.recarregar);
  return (
    <TelaConta titulo={t('Suas práticas')}>
      {ligado ? (
        <ComRecurso recurso={recurso}>{(d) => <Conteudo dados={d} />}</ComRecurso>
      ) : (
        <>
          <LigarHistorico />
          <Apagar />
        </>
      )}
    </TelaConta>
  );
}

function Conteudo({ dados }: { dados: RespostaPraticas }) {
  const { excluir } = useHistorico();
  const { mudarPreferencias } = useConta();
  const { aviso, enviar } = useEnvio();
  const hoje = diaDe(new Date());
  return (
    <>
      <Semana dias={dados.dias} hoje={hoje} />
      <Calendario dias={dados.dias} hoje={hoje} />
      {aviso ? <Aviso texto={aviso} /> : null}
      <Text style={styles.titulo} accessibilityRole="header">
        {t('Últimas práticas')}
      </Text>
      {dados.recentes.length === 0 && (
        <Text testID="historico-vazio" style={styles.texto}>
          {t('A próxima prática que você fizer aparece aqui.')}
        </Text>
      )}
      {dados.recentes.map((p) => (
        <Linha key={p.id} pratica={p} onExcluir={() => void enviar(() => excluir(p.id))} />
      ))}
      <Link
        testID="desligar-historico"
        rotulo={t('Parar de guardar minhas práticas')}
        onPress={() => void enviar(() => mudarPreferencias({ historico: false }))}
      />
      <Apagar />
    </>
  );
}

const dataCurta = (dia: string) => new Date(`${dia}T12:00`).toLocaleDateString(localeDaTela(), { day: '2-digit', month: '2-digit' });

function Linha({ pratica: p, onExcluir }: { pratica: Pratica; onExcluir: () => void }) {
  const resumo = `${dataCurta(p.dia)} · ${formatarDuracao(p.segundos)} · ${p.posturas === 1 ? t('1 postura') : t('{n} posturas', { n: p.posturas })}`;
  return (
    <View style={styles.linha} testID="pratica">
      <Pressable
        onPress={() => router.push(telaDePraticar(p.tipo, p.alvo))}
        style={styles.linhaTexto}
        accessibilityRole="button"
        accessibilityLabel={`${p.nome}. ${resumo}`}
        accessibilityHint={t('Praticar de novo')}
      >
        <Text style={styles.nome} numberOfLines={2}>
          {p.nome}
        </Text>
        <Text style={styles.resumo}>{resumo}</Text>
      </Pressable>
      <Pressable
        testID="excluir-pratica"
        onPress={onExcluir}
        style={styles.excluir}
        accessibilityRole="button"
        accessibilityLabel={t('Tirar do histórico: {nome}, {data}', { nome: p.nome, data: dataCurta(p.dia) })}
      >
        <IconeFechar />
      </Pressable>
    </View>
  );
}

function Apagar() {
  const { limpar } = useHistorico();
  const { aviso, ocupado, enviar } = useEnvio();
  const [confirmar, setConfirmar] = useState(false);
  return (
    <>
      <Link testID="apagar-historico" rotulo={t('Apagar todo o histórico')} onPress={() => setConfirmar(true)} />
      {confirmar && (
        <Dialogo
          titulo={t('Apagar todo o histórico?')}
          texto={t('Todas as práticas guardadas serão apagadas. Não dá para desfazer.')}
          ficar={t('Manter')}
          onFicar={() => setConfirmar(false)}
          seguir={t('Apagar tudo')}
          onSeguir={async () => {
            if (await enviar(limpar)) setConfirmar(false);
          }}
          ocupado={ocupado}
          erro={aviso}
        />
      )}
    </>
  );
}

const styles = criarEstilos(() => ({
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  linhaTexto: { flex: 1, minHeight: 60, justifyContent: 'center', paddingVertical: 10, paddingLeft: 16, gap: 2 },
  nome: { fontFamily: fonte.semi, fontSize: tam.corpo, lineHeight: 22, color: cor.contorno },
  resumo: { fontFamily: fonte.texto, fontSize: tam.peq, color: cor.tinta2 },
  excluir: { width: alvo, height: alvo, alignItems: 'center', justifyContent: 'center' },
}));
