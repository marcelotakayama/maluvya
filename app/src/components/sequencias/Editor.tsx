import { formatarDuracao, moverItem, resumoDaSequencia, tempoComum, trocaDeLado } from '@maluvya/content';
import type { ItemSequencia } from '@maluvya/contrato';
import { router, usePreventRemove } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Aviso, Botao, Caixa, Campo, CampoTexto } from '@/components/conta/Formulario';
import { IconeSeguir, IconeTempo, IconeVoltar } from '@/components/Icones';
import { Dialogo } from '@/components/sequencias/Dialogo';
import { FolhaTempo } from '@/components/sequencias/FolhaTempo';
import { ListaArrastavel } from '@/components/sequencias/ListaArrastavel';
import { MiniaturaPose } from '@/components/sequencias/MiniaturaPose';
import { SeletorPosturas } from '@/components/sequencias/SeletorPosturas';
import { poseDoSlug } from '@/lib/catalogo';
import { rotuloDoTempo } from '@/lib/sequencias/rotulos';
import type { Resultado } from '@/lib/conta/tipos';
import { useEnvio } from '@/lib/conta/useEnvio';
import { novoId } from '@/lib/novoId';
import { alvo, cor, fonte, raio, tam, traco } from '@/theme/tokens';

type ItemEditado = ItemSequencia & { chave: string };
type Folha = { tipo: 'todas' } | { tipo: 'descanso' } | { tipo: 'item'; chave: string };

const TEMPOS_POSTURA = [15, 30, 45, 60, 90, 120];
const TEMPOS_DESCANSO = [5, 10, 15, 20, 30, 60];

const comChave = (i: ItemSequencia): ItemEditado => ({ ...i, chave: novoId() });
const semChave = ({ pose, duracao, lados }: ItemEditado): ItemSequencia => ({ pose, duracao, ...(lados && { lados }) });
/** Postura recém-escolhida: já vem com os dois lados quando o passo a passo pede. */
const itemNovo = (slug: string, duracao: number | null): ItemEditado => {
  const pose = poseDoSlug(slug);
  return comChave({ pose: slug, duracao, lados: pose ? trocaDeLado(pose) : false });
};

export type Rascunho = { nome: string; descricao: string; itens: ItemSequencia[]; descanso: number | null };

interface Props {
  titulo: string;
  original?: Omit<Rascunho, 'descricao'> & { descricao?: string };
  /** Pede a descrição (sequência que vai para todos). */
  comDescricao?: boolean;
  /** Aviso acima do nome. */
  nota?: string;
  rotuloSalvar: string;
  salvar: (r: Rascunho) => Promise<Resultado>;
  aoSalvar: () => void;
  /** Para onde voltar quando a tela foi aberta direto pelo link. */
  semVolta: '/sequencias' | '/publicacoes';
}

/** Monta uma sequência: a pessoal e a publicada para todos usam o mesmo editor. */
export function Editor({ titulo, original, comDescricao, nota, rotuloSalvar, salvar, aoSalvar, semVolta }: Props) {
  const insets = useSafeAreaInsets();
  const rolagem = useAnimatedRef<Animated.ScrollView>();
  const { erros, aviso, ocupado, enviar, limparErro } = useEnvio();

  const [nome, setNome] = useState(original?.nome ?? '');
  const [descricao, setDescricao] = useState(original?.descricao ?? '');
  const [itens, setItens] = useState<ItemEditado[]>(() => (original?.itens ?? []).map(comChave));
  const [descanso, setDescanso] = useState<number | null>(original?.descanso ?? null);
  /** Tempo das próximas posturas adicionadas. */
  const [padrao, setPadrao] = useState<number | null>(() => {
    const comum = tempoComum(original?.itens ?? []);
    return comum === 'varia' ? null : comum;
  });
  const [escolhendo, setEscolhendo] = useState(false);
  const [folha, setFolha] = useState<Folha | null>(null);

  // Sair sem salvar pede confirmação.
  const [salva, setSalva] = useState(false);
  const [saida, setSaida] = useState<{ repetir: () => void } | null>(null);
  const [descartar, setDescartar] = useState(false);
  const [inicial] = useState(() => JSON.stringify([nome, descricao, itens.map(semChave), descanso]));
  const mudou = JSON.stringify([nome, descricao, itens.map(semChave), descanso]) !== inicial;
  usePreventRemove(mudou && !salva && !descartar, ({ repeat }) => setSaida({ repetir: repeat }));

  const terminar = useEffectEvent(aoSalvar);
  useEffect(() => {
    if (salva) terminar();
  }, [salva]);

  function voltar() {
    if (router.canGoBack()) router.back();
    else router.replace(semVolta);
  }

  async function gravar() {
    if (await enviar(() => salvar({ nome, descricao, itens: itens.map(semChave), descanso }))) return setSalva(true);
    // Os erros aparecem no campo, no alto da tela.
    rolagem.current?.scrollTo({ y: 0, animated: true });
  }

  const comum = itens.length ? tempoComum(itens) : padrao;
  const mover = (chave: string, para: number) =>
    setItens((l) =>
      moverItem(
        l,
        l.findIndex((i) => i.chave === chave),
        para,
      ),
    );
  const mudarItem = (chave: string, novo: Partial<ItemSequencia>) =>
    setItens((l) => l.map((i) => (i.chave === chave ? { ...i, ...novo } : i)));
  const naSequencia = useMemo(() => new Set(itens.map((i) => i.pose)), [itens]);

  return (
    <KeyboardAvoidingView style={styles.tela} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Head>
        <title>{`${titulo} · Maluvya`}</title>
      </Head>
      <Animated.ScrollView
        ref={rolagem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.coluna, { paddingTop: insets.top + 8, paddingBottom: 32 }]}
      >
        <Pressable testID="voltar" onPress={voltar} style={styles.voltar} accessibilityRole="button" accessibilityLabel="Voltar">
          <IconeVoltar />
        </Pressable>
        <Text style={styles.titulo} accessibilityRole="header">
          {titulo}
        </Text>
        {nota ? (
          <View style={{ marginBottom: 18 }}>
            <Aviso tipo="info" texto={nota} />
          </View>
        ) : null}
        <Campo
          testID="nome"
          rotulo="Nome"
          value={nome}
          onChangeText={(t) => {
            setNome(t);
            limparErro('nome');
          }}
          erro={erros.nome}
          placeholder="Ex.: Depois do treino de perna"
          maxLength={80}
          returnKeyType="done"
        />
        {comDescricao && (
          <View style={{ marginTop: 18 }}>
            <CampoTexto
              testID="descricao"
              rotulo="Descrição"
              value={descricao}
              onChangeText={(t) => {
                setDescricao(t);
                limparErro('descricao');
              }}
              erro={erros.descricao}
              placeholder="Para que serve e quando fazer"
              maxLength={500}
              style={{ minHeight: 96 }}
            />
          </View>
        )}

        <View style={styles.secao}>
          <Text style={styles.subtitulo} accessibilityRole="header">
            Posturas
          </Text>
          {itens.length > 1 && <Text style={styles.dica}>Arraste pela alça para mudar a ordem. Toque na postura para ajustar.</Text>}
          {erros.itens ? <Aviso texto={erros.itens} /> : null}
          <ListaArrastavel
            itens={itens}
            rolagem={rolagem}
            onMover={mover}
            desenhar={(item, n, alca) => (
              <View style={styles.item}>
                {alca}
                <Pressable
                  testID={`item-${n}`}
                  style={styles.itemToque}
                  onPress={() => setFolha({ tipo: 'item', chave: item.chave })}
                  accessibilityRole="button"
                  accessibilityLabel={`${n + 1}. ${nomeDa(item.pose)}, ${rotuloDoTempo(item)}`}
                  accessibilityHint="Ajusta o tempo, a ordem ou remove"
                >
                  <MiniaturaPose slug={item.pose} tamanho={56} />
                  <Text style={styles.nome} numberOfLines={2}>
                    {nomeDa(item.pose)}
                  </Text>
                  <View style={[styles.tempo, item.duracao !== null && styles.tempoDefinido]}>
                    <Text style={styles.tempoTxt}>{rotuloDoTempo(item)}</Text>
                  </View>
                </Pressable>
              </View>
            )}
          />
          <Botao
            testID="adicionar-posturas"
            secundario={itens.length > 0}
            rotulo={itens.length ? 'Adicionar mais posturas' : 'Adicionar posturas'}
            onPress={() => setEscolhendo(true)}
          />
        </View>

        <View style={styles.secao}>
          <Text style={styles.subtitulo} accessibilityRole="header">
            Tempos (opcional)
          </Text>
          <Text style={styles.dica}>Com tempo, o app passa de uma postura para a outra sozinho. Sem tempo, você avança quando quiser.</Text>
          {erros.descanso ? <Aviso texto={erros.descanso} /> : null}
          <LinhaTempo
            testID="tempo-todas"
            rotulo="Tempo de cada postura"
            valor={comum === 'varia' ? 'Varia' : comum === null ? 'Sem tempo' : formatarDuracao(comum)}
            onPress={() => setFolha({ tipo: 'todas' })}
          />
          <LinhaTempo
            testID="tempo-descanso"
            rotulo="Descanso entre elas"
            valor={descanso === null ? 'Sem descanso' : formatarDuracao(descanso)}
            onPress={() => setFolha({ tipo: 'descanso' })}
          />
        </View>
      </Animated.ScrollView>

      <View style={[styles.rodape, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.rodapeColuna}>
          {aviso ? <Aviso texto={aviso} /> : null}
          {itens.length > 0 && (
            <Text testID="resumo" style={styles.resumo}>
              {resumoDaSequencia(itens, descanso)}
            </Text>
          )}
          <Botao testID="salvar" rotulo={rotuloSalvar} onPress={gravar} ocupado={ocupado} />
        </View>
      </View>

      {escolhendo && (
        <SeletorPosturas
          jaNaSequencia={naSequencia}
          onFechar={() => setEscolhendo(false)}
          onAdicionar={(slugs) => {
            setItens((l) => [...l, ...slugs.map((slug) => itemNovo(slug, padrao))]);
            limparErro('itens');
            setEscolhendo(false);
          }}
        />
      )}
      {folha?.tipo === 'todas' && (
        <FolhaTempo
          titulo="Tempo de cada postura"
          apoio="Vale para todas. Para mudar só uma, toque nela na lista."
          tempo={comum === 'varia' ? null : comum}
          rotuloVazio="Sem tempo"
          opcoes={TEMPOS_POSTURA}
          onMudar={(t) => {
            setPadrao(t);
            setItens((l) => l.map((i) => ({ ...i, duracao: t })));
          }}
          onFechar={() => setFolha(null)}
        />
      )}
      {folha?.tipo === 'descanso' && (
        <FolhaTempo
          titulo="Descanso entre as posturas"
          apoio="Tempo para trocar de posição."
          tempo={descanso}
          rotuloVazio="Sem descanso"
          opcoes={TEMPOS_DESCANSO}
          onMudar={setDescanso}
          onFechar={() => setFolha(null)}
        />
      )}
      {folha?.tipo === 'item' && (
        <FolhaItem
          itens={itens}
          chave={folha.chave}
          onMudar={(novo) => mudarItem(folha.chave, novo)}
          onMover={(para) => mover(folha.chave, para)}
          onRepetir={() => {
            setItens((l) => l.flatMap((i) => (i.chave === folha.chave ? [i, comChave(i)] : [i])));
            setFolha(null);
          }}
          onRemover={() => {
            setFolha(null);
            setItens((l) => l.filter((i) => i.chave !== folha.chave));
          }}
          onFechar={() => setFolha(null)}
        />
      )}
      {saida && (
        <Dialogo
          titulo="Sair sem salvar?"
          texto="O que você mudou nesta sequência será perdido."
          ficar="Continuar editando"
          onFicar={() => setSaida(null)}
          seguir="Sair sem salvar"
          onSeguir={() => {
            setDescartar(true);
            setSaida(null);
            saida.repetir();
          }}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const nomeDa = (slug: string) => poseDoSlug(slug)?.nome ?? 'Postura indisponível';

function LinhaTempo({ rotulo, valor, onPress, testID }: { rotulo: string; valor: string; onPress: () => void; testID: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={styles.linhaTempo}
      accessibilityRole="button"
      accessibilityLabel={`${rotulo}: ${valor}`}
    >
      <IconeTempo />
      <Text style={styles.linhaRotulo}>{rotulo}</Text>
      <Text style={styles.linhaValor}>{valor}</Text>
      <IconeSeguir />
    </Pressable>
  );
}

interface FolhaItemProps {
  itens: ItemEditado[];
  chave: string;
  onMudar: (novo: Partial<ItemSequencia>) => void;
  onMover: (para: number) => void;
  onRepetir: () => void;
  onRemover: () => void;
  onFechar: () => void;
}

/** Tudo sobre uma postura da sequência, inclusive mover sem arrastar. */
function FolhaItem({ itens, chave, onMudar, onMover, onRepetir, onRemover, onFechar }: FolhaItemProps) {
  const n = itens.findIndex((i) => i.chave === chave);
  const item = itens[n];
  if (!item) return null;
  return (
    <FolhaTempo
      titulo={nomeDa(item.pose)}
      apoio={`Postura ${n + 1} de ${itens.length}`}
      tempo={item.duracao}
      rotuloVazio="Sem tempo"
      opcoes={TEMPOS_POSTURA}
      onMudar={(duracao) => onMudar({ duracao })}
      onFechar={onFechar}
    >
      <Caixa testID="item-lados" marcada={Boolean(item.lados)} onAlternar={() => onMudar({ lados: !item.lados })}>
        Fazer dos dois lados, com esse tempo em cada um
      </Caixa>
      <View style={styles.acoes}>
        <Acao testID="item-subir" rotulo="Mover para cima" desativada={n === 0} onPress={() => onMover(n - 1)} />
        <Acao testID="item-descer" rotulo="Mover para baixo" desativada={n === itens.length - 1} onPress={() => onMover(n + 1)} />
        <Acao testID="item-repetir" rotulo="Repetir postura" onPress={onRepetir} />
        <Acao testID="item-remover" rotulo="Remover" onPress={onRemover} />
      </View>
    </FolhaTempo>
  );
}

function Acao({ rotulo, onPress, desativada, testID }: { rotulo: string; onPress: () => void; desativada?: boolean; testID: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={desativada}
      style={[styles.acao, desativada && { opacity: 0.35 }]}
      accessibilityRole="button"
      aria-disabled={desativada}
    >
      <Text style={styles.acaoTxt}>{rotulo}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.papel },
  coluna: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20 },
  voltar: { width: alvo, height: alvo, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontFamily: fonte.nome, fontSize: tam.display, lineHeight: 42, color: cor.contorno, marginTop: 8, marginBottom: 18 },
  secao: { marginTop: 28, gap: 12 },
  subtitulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  dica: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2, marginTop: -6 },
  item: {
    flex: 1,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.contorno,
    backgroundColor: cor.branco,
  },
  itemToque: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 12 },
  nome: { flex: 1, fontFamily: fonte.semi, fontSize: tam.corpo, lineHeight: 22, color: cor.contorno },
  tempo: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: cor.contorno,
    borderStyle: 'dashed',
  },
  tempoDefinido: { borderStyle: 'solid', backgroundColor: cor.regata },
  tempoTxt: { fontFamily: fonte.semi, fontSize: tam.mini, color: cor.contorno },
  linhaTempo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 16,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.contorno,
    backgroundColor: cor.branco,
  },
  linhaRotulo: { flex: 1, fontFamily: fonte.texto, fontSize: tam.corpo, color: cor.contorno },
  linhaValor: { fontFamily: fonte.semi, fontSize: tam.corpo, color: cor.contorno },
  rodape: { paddingTop: 10, borderTopWidth: traco, borderTopColor: cor.contorno, backgroundColor: cor.branco },
  rodapeColuna: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20, gap: 6 },
  resumo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.tinta2, textAlign: 'center' },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  acao: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: alvo,
    paddingHorizontal: 12,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.contorno,
    backgroundColor: cor.branco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acaoTxt: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno, textAlign: 'center' },
});
