import {
  contaComoPratica,
  diaDe,
  formatarDuracao,
  formatarRelogio,
  REGIOES,
  resumir,
  semanasSeguidas,
  trocaDeLado,
  type Etapa,
  type Pose,
  type Pratica,
} from '@maluvya/content';
import type { Pratica as PraticaFeita, Sequencia } from '@maluvya/contrato';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { IconeFechar, IconePausar, IconeSeguir, IconeSom, IconeTocar, IconeVoltar } from '@/components/Icones';
import { ImagemPose } from '@/components/ImagemPose';
import { AntesDeComecar } from '@/components/sequencias/AntesDeComecar';
import { Dialogo } from '@/components/sequencias/Dialogo';
import { MiniaturaPose } from '@/components/sequencias/MiniaturaPose';
import { rotuloDasSemanas, Semana } from '@/components/historico/Semana';
import { ComCompartilhada } from '@/components/sequencias/ComCompartilhada';
import { useHistorico } from '@/lib/HistoricoProvider';
import { novoId } from '@/lib/novoId';
import { ComPronta } from '@/components/sequencias/ComPronta';
import { ComSequencia, irParaSequencias } from '@/components/sequencias/TelaSequencia';
import { useAnotacoes } from '@/lib/AnotacoesProvider';
import { AjudouAPratica } from '@/components/historico/AjudouAPratica';
import { CompartilharPratica } from '@/components/cartao/CompartilharPratica';
import { poseDoSlug } from '@/lib/catalogo';
import { toqueAviso, toqueSelecao } from '@/lib/haptics';
import { prepararSons, tocar } from '@/lib/sons';
import { useSom } from '@/lib/useSom';
import { useSegurarTema } from '@/theme/tema';
import { usePratica } from '@/lib/sequencias/usePratica';
import { alvo, cor, fonte, raio, tam, tomDoTipo, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

export default function Praticar() {
  const { id, pronta, pose, codigo } = useLocalSearchParams<{ id?: string; pronta?: string; pose?: string; codigo?: string }>();
  if (pose) return <UmaPostura slug={pose} />;
  if (pronta) return <ComPronta id={pronta}>{(s) => <Sessao sequencia={s} origem={{ tipo: 'pronta', alvo: pronta }} />}</ComPronta>;
  if (codigo)
    return (
      <ComCompartilhada codigo={codigo}>
        {(s) => <Sessao sequencia={s} origem={{ tipo: 'compartilhada', alvo: codigo }} />}
      </ComCompartilhada>
    );
  return <ComSequencia id={id}>{(s) => <Sessao sequencia={s} origem={{ tipo: 'sequencia', alvo: s.id }} />}</ComSequencia>;
}

/** Uma postura só, sem precisar montar uma sequência. */
function UmaPostura({ slug }: { slug: string }) {
  const pose = poseDoSlug(slug);
  const itens = pose ? [{ pose: slug, duracao: 30, lados: trocaDeLado(pose) }] : [];
  return <Sessao sequencia={{ nome: pose?.nome ?? '', itens, descanso: null }} origem={{ tipo: 'postura', alvo: slug }} />;
}

function sair() {
  if (router.canGoBack()) router.back();
  else irParaSequencias();
}

/** De onde veio o que se pratica: vai para o histórico, para praticar de novo. */
type Origem = Pick<PraticaFeita, 'tipo' | 'alvo'>;
type Praticavel = Pick<Sequencia, 'nome' | 'itens' | 'descanso'>;

function Sessao({ sequencia, origem }: { sequencia: Praticavel; origem: Origem }) {
  // Fica com a sequência do começo: a lista pode ser atualizada pela API no meio da prática.
  const [inicial, setInicial] = useState(sequencia);
  const [comecou, setComecou] = useState(false);
  // Postura que esta versão do app não tem fica de fora.
  const itens = useMemo(() => inicial.itens.filter((i) => poseDoSlug(i.pose)), [inicial]);
  if (itens.length === 0) {
    return (
      <TelaConta
        titulo={t('Nada para praticar')}
        apoio={t('As posturas desta sequência não estão disponíveis nesta versão do app. Atualize o app e tente de novo.')}
      />
    );
  }
  if (!comecou) {
    return (
      <AntesDeComecar
        nome={inicial.nome}
        itens={itens}
        descanso={inicial.descanso}
        onItem={origem.tipo === 'postura' ? (item) => setInicial({ ...inicial, itens: [item] }) : undefined}
        onComecar={() => {
          prepararSons();
          setComecou(true);
        }}
      />
    );
  }
  return <Guia nome={inicial.nome} itens={itens} descanso={inicial.descanso} origem={origem} />;
}

function Guia({ nome, itens, descanso, origem }: Praticavel & { origem: Origem }) {
  useKeepAwake();
  useSegurarTema();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const g = usePratica(itens, descanso);
  const { pratica, etapa, restantes, andando } = g;
  const [saindo, setSaindo] = useState(false);
  const [som, alternarSom] = useSom();
  const soar = useEffectEvent((qual: Parameters<typeof tocar>[0]) => {
    if (som) tocar(qual);
  });

  // Voltar do Android ou do navegador no meio da prática pergunta antes.
  usePreventRemove(!pratica.fim, () => {
    g.pausar();
    setSaindo(true);
  });

  // Vibra e soa na troca de etapa e em cada um dos 3 segundos finais: dá para seguir sem olhar para a tela.
  useEffect(() => {
    if (pratica.etapa === 0 && !pratica.fim) return;
    toqueAviso();
    soar('troca');
  }, [pratica.etapa, pratica.fim]);
  const contagemFinal = andando && restantes !== null && restantes > 0 && restantes <= 3 ? restantes : null;
  useEffect(() => {
    if (contagemFinal === null) return;
    toqueSelecao();
    soar('bip');
  }, [contagemFinal]);

  if (pratica.fim) return <Resumo nome={nome} itens={itens} pratica={pratica} origem={origem} onDeNovo={g.recomecar} />;

  const pose = poseDoSlug(itens[etapa.indice]!.pose)!;
  const naPostura = etapa.tipo === 'postura';
  const primeiroLado = etapa.lado === 1;
  const ultima = naPostura && !primeiroLado && etapa.indice === itens.length - 1;
  const seguinte = itens[etapa.indice + 1];
  const fase = FASE[etapa.tipo];
  const lado = Math.min(360, height * 0.38);

  return (
    <View style={[styles.tela, { backgroundColor: naPostura ? tomDoTipo[pose.tipo[0] ?? 'alongamento'] : cor.papel }]}>
      <Head>
        <title>{t('Praticando: {nome} · Maluvya', { nome })}</title>
      </Head>
      <View style={[styles.topo, { paddingTop: insets.top + 8 }]}>
        <Pressable
          testID="fechar-pratica"
          onPress={() => {
            g.pausar();
            setSaindo(true);
          }}
          style={styles.fechar}
          accessibilityRole="button"
          accessibilityLabel={t('Encerrar a prática')}
        >
          <IconeFechar tamanho={24} />
        </Pressable>
        <View
          style={styles.progresso}
          accessibilityRole="progressbar"
          accessibilityLabel={t('Progresso da sequência')}
          aria-valuemin={0}
          aria-valuemax={itens.length}
          aria-valuenow={etapa.indice + 1}
        >
          <View style={[styles.progressoCheio, { width: `${((etapa.indice + (naPostura ? 0.5 : 0)) / itens.length) * 100}%` }]} />
        </View>
        <Pressable
          testID="som"
          onPress={alternarSom}
          style={styles.fechar}
          accessibilityRole="switch"
          aria-checked={som}
          accessibilityLabel={t('Sons da prática')}
        >
          <IconeSom ligado={som} />
        </Pressable>
        <Text testID="posicao" style={styles.posicao}>
          {t('{n} de {total}', { n: etapa.indice + 1, total: itens.length })}
        </Text>
      </View>

      <ScrollView key={etapa.indice} tabIndex={0} contentContainerStyle={styles.centro}>
        <Text testID="fase" style={styles.fase}>
          {fase ? t(fase) : !andando ? t('Pausado') : etapa.lado ? t('{lado}º lado', { lado: etapa.lado }) : t('Agora')}
        </Text>
        <View style={{ width: lado, height: lado }}>
          <ImagemPose
            key={pose.slug}
            slug={pose.slug}
            variante="full"
            style={styles.img}
            contentFit="contain"
            accessible
            accessibilityLabel={pose.descricaoImagem}
          />
        </View>
        <Text testID="nome-pratica" style={styles.nome} accessibilityRole="header" accessibilityLiveRegion="polite">
          {naPostura
            ? pose.nome
            : etapa.tipo === 'troca'
              ? t('Outro lado: {nome}', { nome: pose.nome })
              : t('A seguir: {nome}', { nome: pose.nome })}
        </Text>
        {restantes !== null ? (
          <Text testID="relogio" style={styles.relogio} accessibilityRole="timer">
            {formatarRelogio(restantes)}
          </Text>
        ) : (
          <Text testID="sem-tempo" style={styles.semTempo}>
            {t('No seu tempo · {tempo}', { tempo: formatarRelogio(g.decorridos) })}
          </Text>
        )}
        <ComoFazer pose={pose} />
      </ScrollView>

      <View style={[styles.controles, { paddingBottom: insets.bottom + 14 }]}>
        <View style={styles.controlesLinha}>
          <Pressable
            testID="anterior"
            onPress={g.anterior}
            style={styles.redondo}
            accessibilityRole="button"
            accessibilityLabel={
              pratica.etapa <= 1 ? t('Recomeçar a postura') : etapa.lado === 2 ? t('Voltar ao 1º lado') : t('Postura anterior')
            }
          >
            <IconeVoltar />
          </Pressable>
          {etapa.duracao === null ? (
            <Pressable testID="proxima" onPress={g.proxima} style={styles.principal} accessibilityRole="button">
              <Text style={styles.principalTxt}>{primeiroLado ? t('Trocar de lado') : ultima ? t('Concluir') : t('Próxima')}</Text>
            </Pressable>
          ) : (
            <>
              <Pressable testID="pausar" onPress={andando ? g.pausar : g.continuar} style={styles.principal} accessibilityRole="button">
                {andando ? <IconePausar corTraco={cor.inverso} /> : <IconeTocar corTraco={cor.inverso} />}
                <Text style={styles.principalTxt}>{andando ? t('Pausar') : t('Continuar')}</Text>
              </Pressable>
              <Pressable
                testID="proxima"
                onPress={g.proxima}
                style={styles.redondo}
                accessibilityRole="button"
                accessibilityLabel={
                  !naPostura ? t('Começar já') : primeiroLado ? t('Trocar de lado') : ultima ? t('Concluir') : t('Próxima postura')
                }
              >
                <IconeSeguir tamanho={26} />
              </Pressable>
            </>
          )}
        </View>
        <Text style={styles.seguinte} numberOfLines={1}>
          {!naPostura
            ? t('Toque na seta para começar já')
            : primeiroLado
              ? t('Depois: troque de lado')
              : seguinte
                ? t('Depois: {nome}', { nome: poseDoSlug(seguinte.pose)?.nome })
                : t('Última postura')}
        </Text>
      </View>

      {saindo && (
        <Dialogo
          titulo={t('Encerrar a prática?')}
          texto={t('Ela está pausada. Você pode continuar de onde parou.')}
          ficar={t('Continuar praticando')}
          onFicar={() => {
            setSaindo(false);
            g.continuar();
          }}
          seguir={t('Encerrar')}
          onSeguir={() => {
            setSaindo(false);
            g.encerrar();
          }}
        />
      )}
    </View>
  );
}

const FASE: Partial<Record<Etapa['tipo'], string>> = { preparo: 'Prepare-se', descanso: 'Descanso', troca: 'Troque de lado' };

function ComoFazer({ pose }: { pose: Pose }) {
  const nota = useAnotacoes().anotacao(pose.slug);
  return (
    <View style={styles.comoFazer}>
      <Text style={styles.comoTitulo} accessibilityRole="header">
        {t('Como fazer')}
      </Text>
      {pose.passos.map((p, i) => (
        <Text key={p} style={styles.passo}>{`${i + 1}. ${p}`}</Text>
      ))}
      {nota ? (
        <Text testID="nota-na-pratica" style={styles.cuidados}>
          {t('Sua anotação: {nota}', { nota })}
        </Text>
      ) : null}
      {pose.cuidados && <Text style={styles.cuidados}>{t('Cuidados: {cuidados}', { cuidados: pose.cuidados })}</Text>}
    </View>
  );
}

/** Guarda a prática que acabou, a não ser que a pessoa tenha desligado o histórico. */
function useGuardar(pratica: Omit<PraticaFeita, 'id' | 'dia'>, valeu: boolean) {
  const { ligado, registrar } = useHistorico();
  // Os de quando a prática acabou: redesenhar o resumo não conta outra.
  const [{ id, dia }] = useState(() => ({ id: novoId(), dia: diaDe(new Date()) }));
  const guardar = useEffectEvent(() => registrar({ ...pratica, id, dia }));
  useEffect(() => {
    if (ligado && valeu) guardar();
  }, [ligado, valeu]);
  return ligado && valeu ? id : null;
}

interface PropsResumo {
  nome: string;
  itens: Sequencia['itens'];
  pratica: Pratica;
  origem: Origem;
  onDeNovo: () => void;
}

function Resumo({ nome, itens, pratica, origem, onDeNovo }: PropsResumo) {
  const r = resumir(pratica, itens.length);
  const valeu = contaComoPratica(r.posturasMs);
  // null: não foi para o histórico (desligado, ou curta demais).
  const guardada = useGuardar(
    { ...origem, nome, segundos: Math.max(1, Math.round(r.totalMs / 1000)), posturas: r.feitas },
    valeu && r.feitas > 0,
  );
  const { ligado, recurso } = useHistorico();
  const hoje = diaDe(new Date());
  const dias = recurso.dados?.dias ?? [];
  const semanas = semanasSeguidas(dias, hoje);
  const feitas = pratica.feitas.map((i) => itens[i]!.pose);
  const regioes = [...new Set(feitas.flatMap((s) => poseDoSlug(s)?.regiao ?? []))];
  const completa = r.feitas === r.total;
  return (
    <TelaConta
      semVoltar
      titulo={completa ? (r.total === 1 ? t('Prática concluída!') : t('Sequência concluída!')) : t('Prática encerrada')}
      apoio={nome}
    >
      <View style={styles.numeros}>
        <Numero testID="resumo-tempo" valor={formatarDuracao(r.totalMs / 1000)} rotulo={t('de prática')} />
        <Numero
          testID="resumo-posturas"
          valor={completa ? String(r.total) : t('{n} de {total}', { n: r.feitas, total: r.total })}
          rotulo={r.total === 1 ? t('postura') : t('posturas')}
        />
      </View>
      {r.descansoMs >= 1000 && (
        <Text style={styles.detalhe}>
          {t('{tempo} nas posturas e {descanso} entre elas.', {
            tempo: formatarDuracao(r.posturasMs / 1000),
            descanso: formatarDuracao(r.descansoMs / 1000),
          })}
        </Text>
      )}
      {feitas.length > 0 && (
        <>
          <View style={styles.miniaturas}>
            {feitas.map((s, n) => (
              <MiniaturaPose key={n} slug={s} tamanho={52} />
            ))}
          </View>
          <Text testID="resumo-regioes" style={styles.detalhe}>
            {t('Você trabalhou: {regioes}.', { regioes: regioes.map((x) => t(REGIOES[x]).toLowerCase()).join(', ') })}
          </Text>
        </>
      )}
      {guardada && <AjudouAPratica id={guardada} />}
      {ligado && (
        <View style={styles.semana}>
          <Semana dias={dias} hoje={hoje} />
        </View>
      )}
      {valeu && feitas[0] && (
        <CompartilharPratica
          slug={feitas[0]}
          chamada={t('Pratiquei hoje')}
          titulo={nome}
          linhas={[
            `${r.feitas === 1 ? t('1 postura') : t('{n} posturas', { n: r.feitas })} · ${formatarDuracao(r.totalMs / 1000)}`,
            ...(ligado && semanas > 0 ? [rotuloDasSemanas(semanas)] : []),
          ]}
        />
      )}
      <Botao testID="concluir" rotulo={t('Fechar')} onPress={sair} />
      <Botao testID="de-novo" secundario rotulo={t('Fazer de novo')} onPress={onDeNovo} />
    </TelaConta>
  );
}

function Numero({ valor, rotulo, testID }: { valor: string; rotulo: string; testID: string }) {
  return (
    <View style={styles.numero} accessible accessibilityLabel={`${valor} ${rotulo}`}>
      <Text testID={testID} style={styles.numeroValor}>
        {valor}
      </Text>
      <Text style={styles.numeroRotulo}>{rotulo}</Text>
    </View>
  );
}

const styles = criarEstilos(() => ({
  tela: { flex: 1 },
  topo: { width: '100%', maxWidth: 720, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  fechar: { width: alvo, height: alvo, alignItems: 'center', justifyContent: 'center' },
  progresso: {
    flex: 1,
    height: 14,
    borderRadius: 7,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
    overflow: 'hidden',
  },
  progressoCheio: { height: '100%', backgroundColor: cor.regata },
  posicao: { minWidth: 56, fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno, textAlign: 'right' },
  centro: { width: '100%', maxWidth: 640, alignSelf: 'center', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 32 },
  fase: { fontFamily: fonte.semi, fontSize: tam.corpo, color: cor.tinta2, marginTop: 8 },
  img: { flex: 1 },
  nome: { fontFamily: fonte.nome, fontSize: tam.titulo, lineHeight: 34, color: cor.contorno, textAlign: 'center', marginTop: 8 },
  relogio: { fontFamily: fonte.negrito, fontSize: 72, lineHeight: 84, color: cor.contorno, fontVariant: ['tabular-nums'] },
  semTempo: { fontFamily: fonte.semi, fontSize: tam.sub, color: cor.contorno, marginVertical: 14, fontVariant: ['tabular-nums'] },
  comoFazer: {
    width: '100%',
    marginTop: 16,
    padding: 18,
    gap: 10,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  comoTitulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  passo: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 26, color: cor.contorno },
  cuidados: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 23, color: cor.tinta2 },
  controles: { paddingTop: 12, gap: 6, borderTopWidth: traco, borderTopColor: cor.borda, backgroundColor: cor.folha },
  controlesLinha: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
  },
  redondo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
    alignItems: 'center',
    justifyContent: 'center',
  },
  principal: {
    flex: 1,
    minHeight: 60,
    flexDirection: 'row',
    gap: 8,
    borderRadius: 999,
    backgroundColor: cor.acao,
    alignItems: 'center',
    justifyContent: 'center',
  },
  principalTxt: { fontFamily: fonte.negrito, fontSize: tam.sub, color: cor.inverso },
  seguinte: { fontFamily: fonte.texto, fontSize: tam.peq, color: cor.tinta2, textAlign: 'center', paddingHorizontal: 20 },
  numeros: { flexDirection: 'row', gap: 12 },
  numero: {
    flex: 1,
    padding: 16,
    alignItems: 'center',
    gap: 2,
    borderRadius: raio.tile,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.regata,
  },
  numeroValor: { fontFamily: fonte.nome, fontSize: tam.titulo, color: cor.contorno, textAlign: 'center' },
  numeroRotulo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  detalhe: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2 },
  semana: { padding: 16, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.folha },
  miniaturas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
}));
