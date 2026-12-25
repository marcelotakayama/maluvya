import { buscarPoses, filtrosVazios, REGIAO_KEYS, REGIOES, type Pose, type Regiao } from '@maluvya/content';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Botao } from '@/components/conta/Formulario';
import { Chip } from '@/components/Chip';
import { IconeBusca, IconeFechar } from '@/components/Icones';
import { catalogo } from '@/lib/catalogo';
import { toqueSelecao } from '@/lib/haptics';
import { fonteImagem } from '@/lib/imagens';
import { useLargura } from '@/lib/useLargura';
import { alvo, cor, fonte, raio, tam, tomDoTipo, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

interface Props {
  /** Posturas que já estão na sequência (podem entrar de novo). */
  jaNaSequencia: ReadonlySet<string>;
  onAdicionar: (slugs: string[]) => void;
  onFechar: () => void;
}

const LARGURA = 760;
const regioes = REGIAO_KEYS.filter((r) => catalogo.poses.some((p) => p.regiao.includes(r)));

/** Escolha de várias posturas de uma vez; entram na ordem em que foram tocadas. */
export function SeletorPosturas({ jaNaSequencia, onAdicionar, onFechar }: Props) {
  const insets = useSafeAreaInsets();
  const largura = Math.min(useLargura() || 400, LARGURA);
  const colunas = largura < 480 ? 2 : largura < 680 ? 3 : 4;
  const [q, setQ] = useState('');
  const [regiao, setRegiao] = useState<Regiao | null>(null);
  const [escolhidas, setEscolhidas] = useState<string[]>([]);

  const resultados = useMemo(
    () => buscarPoses(catalogo.poses, { ...filtrosVazios(), regiao: regiao ? [regiao] : [] }, q).resultados,
    [q, regiao],
  );

  const alternar = (slug: string) => {
    toqueSelecao();
    setEscolhidas((e) => (e.includes(slug) ? e.filter((s) => s !== slug) : [...e, slug]));
  };

  const n = escolhidas.length;
  return (
    <Modal visible animationType="slide" onRequestClose={onFechar}>
      <View style={[styles.tela, { paddingTop: insets.top + 8 }]}>
        <View style={styles.coluna}>
          <View style={styles.topo}>
            <Text style={styles.titulo} accessibilityRole="header">
              {t('Escolha as posturas')}
            </Text>
            <Pressable
              testID="seletor-fechar"
              onPress={onFechar}
              style={styles.fechar}
              accessibilityRole="button"
              accessibilityLabel={t('Fechar sem adicionar')}
            >
              <IconeFechar tamanho={22} />
            </Pressable>
          </View>
          <View style={styles.campo}>
            <IconeBusca />
            <TextInput
              testID="seletor-busca"
              value={q}
              onChangeText={setQ}
              placeholder={t('Ex.: alongar posterior de coxa')}
              placeholderTextColor={cor.tinta2}
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel={t('Buscar postura')}
              style={styles.input}
            />
          </View>
        </View>
        <View style={styles.faixa}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.regioes}
          >
            {regioes.map((r) => (
              <Chip
                key={r}
                testID={`regiao-${r}`}
                rotulo={t(REGIOES[r])}
                selecionado={regiao === r}
                onPress={() => setRegiao(regiao === r ? null : r)}
              />
            ))}
          </ScrollView>
        </View>
        <FlatList
          key={colunas}
          data={resultados}
          numColumns={colunas}
          keyExtractor={(p) => p.slug}
          keyboardShouldPersistTaps="handled"
          style={styles.lista}
          contentContainerStyle={styles.grade}
          extraData={escolhidas}
          renderItem={({ item }) => (
            <Opcao
              pose={item}
              largura={`${100 / colunas}%`}
              ordem={escolhidas.indexOf(item.slug) + 1}
              jaTem={jaNaSequencia.has(item.slug)}
              onPress={() => alternar(item.slug)}
            />
          )}
          ListEmptyComponent={<Text style={styles.vazio}>{t('Nenhuma postura encontrada. Tente outro nome ou tire o filtro.')}</Text>}
        />
        <View style={[styles.rodape, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.coluna}>
            {n > 0 ? (
              <Botao
                testID="seletor-adicionar"
                rotulo={n === 1 ? t('Adicionar 1 postura') : t('Adicionar {n} posturas', { n })}
                onPress={() => onAdicionar(escolhidas)}
              />
            ) : (
              <Text style={styles.dica}>{t('Toque nas posturas, na ordem em que quer fazer.')}</Text>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Opcao({
  pose,
  largura,
  ordem,
  jaTem,
  onPress,
}: {
  pose: Pose;
  largura: `${number}%`;
  ordem: number;
  jaTem: boolean;
  onPress: () => void;
}) {
  const img = fonteImagem(pose.slug, 'card');
  const marcada = ordem > 0;
  return (
    <View style={{ width: largura, padding: 6 }}>
      <Pressable
        testID={`opcao-${pose.slug}`}
        onPress={onPress}
        style={[styles.opcao, marcada && styles.opcaoMarcada]}
        accessibilityRole="checkbox"
        aria-checked={marcada}
        accessibilityLabel={`${pose.nome}${jaTem ? t(', já está na sequência') : ''}`}
      >
        <View style={[styles.arte, { backgroundColor: tomDoTipo[pose.tipo[0] ?? 'alongamento'] }]}>
          {img && <Image source={img} style={styles.img} contentFit="contain" accessible={false} accessibilityLabel="" />}
          {marcada && (
            <View style={styles.ordem}>
              <Text style={styles.ordemTxt}>{ordem}</Text>
            </View>
          )}
        </View>
        <Text style={styles.nome} numberOfLines={2}>
          {pose.nome}
        </Text>
        <Text style={styles.jaTem}>{jaTem ? t('Já na sequência') : '\u00A0'}</Text>
      </Pressable>
    </View>
  );
}

const styles = criarEstilos(() => ({
  tela: { flex: 1, backgroundColor: cor.papel },
  coluna: { width: '100%', maxWidth: LARGURA, alignSelf: 'center', paddingHorizontal: 20 },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { flex: 1, fontFamily: fonte.nome, fontSize: tam.titulo, color: cor.contorno },
  fechar: { width: alvo, height: alvo, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  campo: {
    marginTop: 8,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  input: { flex: 1, minHeight: 48, fontFamily: fonte.texto, fontSize: tam.corpo, color: cor.contorno },
  faixa: { width: '100%', maxWidth: LARGURA, alignSelf: 'center' },
  regioes: { gap: 8, paddingHorizontal: 20, paddingVertical: 12 },
  lista: { flex: 1, width: '100%', maxWidth: LARGURA, alignSelf: 'center' },
  grade: { paddingHorizontal: 14, paddingBottom: 20 },
  opcao: { borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.folha, overflow: 'hidden' },
  opcaoMarcada: { backgroundColor: cor.regata },
  arte: { aspectRatio: 1.15, padding: 4, borderBottomWidth: traco, borderBottomColor: cor.borda },
  img: { flex: 1 },
  ordem: {
    position: 'absolute',
    top: 8,
    right: 8,
    minWidth: 32,
    height: 32,
    paddingHorizontal: 6,
    borderRadius: 16,
    backgroundColor: cor.contorno,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ordemTxt: { fontFamily: fonte.negrito, fontSize: tam.corpo, color: cor.inverso },
  nome: {
    fontFamily: fonte.semi,
    fontSize: tam.peq,
    lineHeight: 19,
    minHeight: 38,
    color: cor.contorno,
    marginTop: 8,
    paddingHorizontal: 10,
  },
  jaTem: { fontFamily: fonte.texto, fontSize: tam.mini, color: cor.contorno, paddingHorizontal: 10, paddingBottom: 8 },
  vazio: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2, textAlign: 'center', padding: 32 },
  rodape: {
    paddingTop: 12,
    minHeight: 82,
    justifyContent: 'center',
    borderTopWidth: traco,
    borderTopColor: cor.borda,
    backgroundColor: cor.folha,
  },
  dica: { fontFamily: fonte.texto, fontSize: tam.peq, color: cor.tinta2, textAlign: 'center' },
}));
