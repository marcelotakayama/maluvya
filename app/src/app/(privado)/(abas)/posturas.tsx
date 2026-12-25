import { FACETAS, rotuloDe, type Faceta } from '@maluvya/content';
import { fonteImagem } from '@/lib/imagens';
import { Image } from 'expo-image';
import Head from 'expo-router/head';
import type { Metadata } from 'expo-router/server';
import { cabecalho } from '@/lib/site';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLargura } from '@/lib/useLargura';
import { Chip } from '@/components/Chip';
import { FiltroSheet, ICONE_FACETA, TITULO_FACETA } from '@/components/FiltroSheet';
import { IconeAbrir, IconeBusca, IconeFechar } from '@/components/Icones';
import { TilePose } from '@/components/TilePose';
import { BotaoConta } from '@/components/conta/BotaoConta';
import { catalogo } from '@/lib/catalogo';
import { toqueAcao, toqueSelecao } from '@/lib/haptics';
import { useBusca } from '@/lib/useBusca';
import { alvo, cor, fonte, larguraMax, tam, traco, criarEstilos } from '@/theme/tokens';

const MARGEM = 20;
const VAO = 16;

const plural = (n: number) => (n === 1 ? 'postura' : 'posturas');

const TITULO = 'Posturas de yoga, alongamento e mobilidade | Maluvya';

export const generateMetadata = (): Metadata =>
  cabecalho({
    titulo: TITULO,
    descricao: 'Biblioteca gratuita de posturas ilustradas, com passo a passo, músculos trabalhados e cuidados.',
    caminho: '/posturas',
  });

export default function Posturas() {
  const insets = useSafeAreaInsets();
  const width = useLargura();
  const busca = useBusca();
  const [aberta, setAberta] = useState<Faceta | null>(null);

  // Na web estática o width chega 0 no servidor: as colunas se ajustam na
  // hidratação, e a largura das células é sempre porcentagem.
  const largura = Math.min(width || 400, larguraMax) - MARGEM * 2;
  const colunas = largura < 560 ? 2 : largura < 860 ? 3 : 4;

  const total = catalogo.poses.length;
  const n = busca.resultados.length;
  const ativos = FACETAS.flatMap((f) => (busca.filtros[f] as string[]).map((v) => ({ faceta: f, valor: v })));

  return (
    <>
      <Head>
        <title>{TITULO}</title>
      </Head>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.tela}
        contentContainerStyle={[styles.conteudo, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }]}
      >
        <View style={styles.coluna}>
          <View style={styles.topo}>
            <Text style={styles.marca} accessibilityRole="header">
              Maluvya
            </Text>
            <BotaoConta />
          </View>
          <Text style={styles.lema}>Posturas de yoga, alongamento e mobilidade, explicadas passo a passo.</Text>

          <View style={styles.campo}>
            <IconeBusca />
            <TextInput
              testID="busca"
              value={busca.q}
              onChangeText={busca.mudarTexto}
              onSubmitEditing={busca.fixarTudo}
              placeholder="Ex.: alongar quadril"
              placeholderTextColor={cor.tinta2}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel="Buscar postura por nome, região, músculo, tipo ou posição"
              style={styles.input}
            />
            {busca.q.length > 0 && (
              <Pressable
                onPress={() => busca.mudarTexto('')}
                style={styles.limparCampo}
                accessibilityRole="button"
                accessibilityLabel="Apagar busca"
              >
                <IconeFechar />
              </Pressable>
            )}
          </View>

          {busca.sugestoes.length > 0 && (
            <Animated.View entering={FadeIn.duration(150)} style={styles.sugestoes}>
              <Text style={styles.sugestoesRotulo}>Filtrando por</Text>
              {busca.sugestoes.map((t) => (
                <Chip key={`${t.faceta}:${t.valor}`} sugerido rotulo={rotuloDe(t.faceta, t.valor)} onPress={() => busca.fixar(t)} />
              ))}
            </Animated.View>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.facetasScroll}
          contentContainerStyle={[styles.facetas, { paddingHorizontal: Math.max(MARGEM, (width - larguraMax) / 2 + MARGEM) }]}
        >
          {FACETAS.map((f) => {
            const qtd = busca.filtros[f].length;
            return (
              <Pressable
                key={f}
                testID={`faceta-${f}`}
                onPress={() => {
                  toqueSelecao();
                  setAberta(f);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${TITULO_FACETA[f]}${qtd ? `, ${qtd} ${qtd === 1 ? 'selecionado' : 'selecionados'}` : ''}`}
                style={[styles.faceta, qtd > 0 && styles.facetaAtiva]}
              >
                {ICONE_FACETA[f]()}
                <Text style={styles.facetaTxt}>{TITULO_FACETA[f]}</Text>
                {qtd > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeTxt}>{qtd}</Text>
                  </View>
                )}
                <IconeAbrir />
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.coluna}>
          {ativos.length > 0 && (
            <View style={styles.ativos}>
              {ativos.map(({ faceta, valor }) => (
                <Chip
                  key={`${faceta}:${valor}`}
                  removivel
                  selecionado
                  rotulo={rotuloDe(faceta, valor)}
                  onPress={() => busca.alternar(faceta, valor)}
                />
              ))}
            </View>
          )}

          <View style={styles.contagemLinha}>
            <Text style={styles.contagem} accessibilityLiveRegion="polite" testID="contagem">
              {busca.temAlgo ? `${n} de ${total} ${plural(total)}` : `${total} ${plural(total)}`}
            </Text>
            {busca.temAlgo && (
              <Pressable
                onPress={() => {
                  toqueAcao();
                  busca.limpar();
                }}
                hitSlop={12}
                accessibilityRole="button"
              >
                <Text style={styles.limpar}>Limpar busca e filtros</Text>
              </Pressable>
            )}
          </View>

          {n === 0 ? (
            <Vazio onLimpar={busca.limpar} />
          ) : (
            <View style={styles.grade}>
              {busca.resultados.map((p) => (
                <Animated.View
                  key={p.slug}
                  layout={LinearTransition.duration(220)}
                  entering={FadeIn.duration(180)}
                  exiting={FadeOut.duration(120)}
                  style={[styles.celula, { width: `${100 / colunas}%` }]}
                >
                  <TilePose pose={p} largura="100%" />
                </Animated.View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <FiltroSheet
        faceta={aberta}
        filtros={busca.filtros}
        contagem={aberta ? busca.contagem(aberta) : new Map()}
        total={n}
        onAlternar={busca.alternar}
        onFechar={() => setAberta(null)}
      />
    </>
  );
}

function Vazio({ onLimpar }: { onLimpar: () => void }) {
  const img = fonteImagem('flexao-em-pe-joelhos-dobrados', 'card');
  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.vazio} testID="vazio">
      {img && <Image source={img} style={styles.vazioImg} contentFit="contain" accessible={false} accessibilityLabel="" />}
      <Text style={styles.vazioTitulo}>Nenhuma postura com essa combinação</Text>
      <Text style={styles.vazioTxt}>Tire um dos filtros ou busque por outro nome.</Text>
      <Pressable
        onPress={() => {
          toqueAcao();
          onLimpar();
        }}
        style={styles.botao}
        accessibilityRole="button"
      >
        <Text style={styles.botaoTxt}>Limpar busca e filtros</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = criarEstilos(() => ({
  tela: { flex: 1, backgroundColor: cor.papel },
  conteudo: { alignItems: 'stretch' },
  coluna: { width: '100%', maxWidth: larguraMax, alignSelf: 'center', paddingHorizontal: MARGEM },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  marca: { fontFamily: fonte.nome, fontSize: 40, lineHeight: 48, color: cor.contorno },
  lema: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.tinta2, marginTop: 4, maxWidth: 520 },
  campo: {
    marginTop: 20,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 18,
    paddingRight: 4,
    borderRadius: 999,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  input: { flex: 1, minHeight: 52, fontFamily: fonte.texto, fontSize: tam.corpo, color: cor.contorno },
  limparCampo: { width: alvo, height: alvo, alignItems: 'center', justifyContent: 'center' },
  sugestoes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 12 },
  sugestoesRotulo: { fontFamily: fonte.texto, fontSize: tam.peq, color: cor.tinta2, marginRight: 2 },
  facetasScroll: { marginTop: 16, flexGrow: 0 },
  facetas: { gap: 10, paddingVertical: 4 },
  faceta: {
    minHeight: alvo,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  facetaAtiva: { backgroundColor: cor.regata },
  facetaTxt: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: cor.contorno,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeTxt: { fontFamily: fonte.negrito, fontSize: tam.mini, color: cor.inverso },
  ativos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  contagemLinha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 14, gap: 12 },
  contagem: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.tinta2 },
  limpar: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.acao, textDecorationLine: 'underline' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -VAO / 2 },
  celula: { paddingHorizontal: VAO / 2, paddingBottom: VAO },
  vazio: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  vazioImg: { width: 180, height: 180 },
  vazioTitulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno, textAlign: 'center' },
  vazioTxt: { fontFamily: fonte.texto, fontSize: tam.corpo, color: cor.tinta2, textAlign: 'center' },
  botao: {
    marginTop: 12,
    minHeight: 52,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: cor.acao,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoTxt: { fontFamily: fonte.negrito, fontSize: tam.corpo, color: cor.inverso },
}));
