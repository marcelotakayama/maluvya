import { DIAS_DA_SEMANA, formatarHorario, mudarHorario, type Horario } from '@maluvya/content';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { Aviso, Botao, Link, TelaConta } from '@/components/conta/Formulario';
import { Carregando } from '@/components/conta/Espera';
import { IconeMais, IconeMenos } from '@/components/Icones';
import { ComPronta } from '@/components/sequencias/ComPronta';
import { ComSequencia } from '@/components/sequencias/TelaSequencia';
import { toqueSelecao } from '@/lib/haptics';
import { apagarLembrete, lerLembrete, salvarLembrete, temLembretes, type AlvoDoLembrete, type Lembrete } from '@/lib/lembretes';
import { cor, criarEstilos, fonte, tam, traco } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const NOVO = { dias: [2, 4, 6], horario: { hora: 7, minuto: 0 } };

/** Marca uma sequência em dias e horário fixos. O celular avisa, e o aviso abre a sequência. */
export default function TelaLembrete() {
  const { tipo, id } = useLocalSearchParams<{ tipo?: string; id?: string }>();
  if (!temLembretes) return <TelaConta titulo={t('Lembrete')} apoio={t('Os lembretes funcionam só no app do celular.')} />;
  if (tipo === 'pronta') return <ComPronta id={id}>{(s) => <Ler alvo={{ tipo, id: s.id }} nome={s.nome} />}</ComPronta>;
  return <ComSequencia id={id}>{(s) => <Ler alvo={{ tipo: 'sequencia', id: s.id }} nome={s.nome} />}</ComSequencia>;
}

function Ler({ alvo: { tipo, id }, nome }: { alvo: AlvoDoLembrete; nome: string }) {
  const [atual, setAtual] = useState<Lembrete | null | undefined>(undefined);
  useEffect(() => {
    void lerLembrete({ tipo, id }).then(setAtual, () => setAtual(null));
  }, [tipo, id]);
  return atual === undefined ? <Carregando /> : <Marcar alvo={{ tipo, id }} nome={nome} atual={atual} />;
}

function Marcar({ alvo, nome, atual }: { alvo: AlvoDoLembrete; nome: string; atual: Lembrete | null }) {
  const [dias, setDias] = useState<number[]>(atual?.dias ?? NOVO.dias);
  const [horario, setHorario] = useState<Horario>(atual?.horario ?? NOVO.horario);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function fazer(acao: () => Promise<boolean>) {
    setAviso(null);
    setOcupado(true);
    try {
      if (await acao()) return router.back();
      setAviso(t('Para receber o lembrete, permita os avisos do Maluvya nas configurações do celular.'));
    } catch {
      setAviso(t('Não foi possível marcar o lembrete. Tente de novo.'));
    }
    setOcupado(false);
  }
  const andar = (minutos: number) => {
    toqueSelecao();
    setHorario(mudarHorario(horario, minutos));
  };

  return (
    <TelaConta titulo={t('Lembrete')} apoio={nome}>
      <Text style={styles.titulo} accessibilityRole="header">
        {t('Em quais dias?')}
      </Text>
      <View style={styles.opcoes}>
        {DIAS_DA_SEMANA.map(({ dia, nome: rotulo }) => (
          <Chip
            key={dia}
            testID={`dia-${dia}`}
            rotulo={t(rotulo)}
            selecionado={dias.includes(dia)}
            onPress={() => setDias(dias.includes(dia) ? dias.filter((d) => d !== dia) : [...dias, dia])}
          />
        ))}
      </View>
      <Text style={styles.titulo} accessibilityRole="header">
        {t('A que horas?')}
      </Text>
      <Text testID="horario" style={styles.horario} accessibilityLiveRegion="polite">
        {formatarHorario(horario)}
      </Text>
      <Ajuste rotulo={t('Hora')} menos={() => andar(-60)} mais={() => andar(60)} />
      <Ajuste rotulo={t('Minutos')} menos={() => andar(-5)} mais={() => andar(5)} />
      {aviso ? <Aviso texto={aviso} /> : null}
      {dias.length === 0 ? <Text style={styles.texto}>{t('Escolha pelo menos um dia.')}</Text> : null}
      <Botao
        testID="salvar-lembrete"
        rotulo={t('Salvar o lembrete')}
        ocupado={ocupado}
        onPress={() => dias.length > 0 && void fazer(() => salvarLembrete(alvo, { nome, dias, horario }))}
      />
      {atual && (
        <Link
          testID="apagar-lembrete"
          rotulo={t('Apagar o lembrete')}
          onPress={() =>
            void fazer(async () => {
              await apagarLembrete(alvo);
              return true;
            })
          }
        />
      )}
      <Text style={styles.texto}>
        {t('O lembrete fica neste aparelho e some se você sair da conta. O celular pode atrasar o aviso em alguns minutos.')}
      </Text>
    </TelaConta>
  );
}

function Ajuste({ rotulo, menos, mais }: { rotulo: string; menos: () => void; mais: () => void }) {
  return (
    <View style={styles.ajuste}>
      <Pressable onPress={menos} style={styles.redondo} accessibilityRole="button" accessibilityLabel={t('Diminuir: {rotulo}', { rotulo })}>
        <IconeMenos />
      </Pressable>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <Pressable onPress={mais} style={styles.redondo} accessibilityRole="button" accessibilityLabel={t('Aumentar: {rotulo}', { rotulo })}>
        <IconeMais />
      </Pressable>
    </View>
  );
}

const styles = criarEstilos(() => ({
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  horario: {
    fontFamily: fonte.negrito,
    fontSize: 56,
    lineHeight: 66,
    color: cor.contorno,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  ajuste: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  redondo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotulo: { fontFamily: fonte.semi, fontSize: tam.corpo, color: cor.contorno },
  texto: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2 },
}));
