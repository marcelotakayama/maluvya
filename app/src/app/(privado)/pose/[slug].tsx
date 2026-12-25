import { MUSCULOS, POSICOES, REGIOES, TIPOS, type Idioma, type Pose } from '@maluvya/content';
import { reservaImagem } from '@/lib/imagens';
import { ImagemPose } from '@/components/ImagemPose';
import { router, type Href, useLocalSearchParams } from 'expo-router';
import Head from 'expo-router/head';
import type { GenerateMetadataFunction, Metadata } from 'expo-router/server';
import { cabecalho } from '@/lib/site';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLargura } from '@/lib/useLargura';
import { Adesivo } from '@/components/Adesivo';
import { AnotacaoDaPostura } from '@/components/AnotacaoDaPostura';
import { RelatarAjuste } from '@/components/RelatarAjuste';
import { RodapeAberto } from '@/components/RodapeAberto';
import { usePapel } from '@/lib/conta/usePapel';
import { Botao } from '@/components/conta/Formulario';
import { FolhaSequencias } from '@/components/sequencias/FolhaSequencias';
import { useComConta } from '@/lib/conta/useComConta';
import { BotaoFavorito } from '@/components/BotaoFavorito';
import { Chip } from '@/components/Chip';
import { IconePosicao, IconeSeguir, IconeVoltar } from '@/components/Icones';
import { TilePose } from '@/components/TilePose';
import { catalogo, poseDoSlug, poseEm } from '@/lib/catalogo';
import { alvo, cor, fonte, larguraMax, raio, tam, tomDoTipo, traco, criarEstilos } from '@/theme/tokens';
import { idiomaAtual, noIdioma, t, traduzirPara } from '@/lib/idioma';

/** Web estática: uma página HTML por pose publicada. */
export function generateStaticParams(): { slug: string }[] {
  return catalogo.poses.map((p) => ({ slug: p.slug }));
}

/** Na web, a imagem do bundle é um objeto com o endereço dentro do site. */
function capaDaPose(slug: string): string | null {
  const img: unknown = reservaImagem(slug, 'full');
  const uri = img && typeof img === 'object' && 'uri' in img ? String(img.uri) : null;
  return uri && `${uri.startsWith('/') ? '' : '/'}${uri}`;
}

const tituloDa = (pose: Pose, idioma: Idioma) => traduzirPara(idioma, '{nome}: passo a passo | Maluvya', { nome: pose.nome });

/** Cabeçalho da página da postura em cada idioma: `/pose/x`, `/en/pose/x` e `/es/pose/x`. */
export function cabecalhoDaPose(slug: unknown, idioma: Idioma): Metadata {
  const pose = poseEm(String(slug), idioma);
  if (!pose) return { title: traduzirPara(idioma, 'Postura não encontrada | Maluvya') };
  return cabecalho({
    titulo: tituloDa(pose, idioma),
    descricao: traduzirPara(idioma, '{nome}: passo a passo, músculos trabalhados e cuidados.', {
      nome: pose.sanscrito ? `${pose.nome} (${pose.sanscrito})` : pose.nome,
    }),
    caminho: `/pose/${pose.slug}`,
    idioma,
    imagem: capaDaPose(pose.slug),
  });
}
export const generateMetadata: GenerateMetadataFunction = async (_pedido, params) => cabecalhoDaPose(params.slug, 'pt');

const MARGEM = 20;
const LARGURA_TEXTO = 680;

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace(noIdioma('/posturas') as Href);
}

/** Toque num músculo ou região: volta para a lista já filtrada por ele. */
function filtrarPor(faceta: 'musculo' | 'regiao', valor: string) {
  router.navigate({ pathname: noIdioma('/posturas'), params: { [faceta]: valor } } as Href);
}

export default function DetalhePose() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const pose = poseDoSlug(slug);
  const insets = useSafeAreaInsets();
  const width = useLargura();
  const comConta = useComConta();
  const { ensina } = usePapel();
  const [adicionando, setAdicionando] = useState(false);

  if (!pose) return <NaoEncontrada topo={insets.top} />;

  const temImagem = !!reservaImagem(pose.slug, 'full');
  const tom = tomDoTipo[pose.tipo[0] ?? 'alongamento'];
  const relacionadas = pose.relacionadas.map(poseDoSlug).filter((p): p is Pose => !!p);

  return (
    <>
      <Head>
        <title>{tituloDa(pose, idiomaAtual())}</title>
      </Head>
      <ScrollView style={styles.tela} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48 }}>
        <View style={styles.coluna}>
          <View style={styles.topo}>
            <Pressable
              testID="voltar"
              onPress={voltar}
              style={styles.voltar}
              accessibilityRole="button"
              accessibilityLabel={t('Voltar para a lista')}
            >
              <IconeVoltar />
            </Pressable>
            <BotaoFavorito tipo="postura" id={pose.slug} nome={pose.nome} style={styles.favorito} />
          </View>

          <Adesivo raio={28} style={styles.arteWrap} face={{ backgroundColor: tom }}>
            <View style={styles.arte}>
              {temImagem && (
                <ImagemPose
                  key={pose.slug}
                  slug={pose.slug}
                  variante="full"
                  style={styles.img}
                  contentFit="contain"
                  accessibilityLabel={pose.descricaoImagem}
                  accessible
                />
              )}
            </View>
          </Adesivo>

          <Text style={styles.nome} accessibilityRole="header" testID="nome-pose">
            {pose.nome}
          </Text>
          {pose.sanscrito && <Text style={styles.sanscrito}>{pose.sanscrito}</Text>}

          <View style={styles.meta}>
            <View style={styles.metaItem} accessible accessibilityLabel={t('Posição: {posicao}', { posicao: t(POSICOES[pose.posicao]) })}>
              <IconePosicao />
              <Text style={styles.metaTxt}>{t(POSICOES[pose.posicao])}</Text>
            </View>
          </View>
          <View style={styles.tipos}>
            {pose.tipo.map((x) => (
              <View key={x} style={[styles.tipo, { backgroundColor: tomDoTipo[x] }]}>
                <Text style={styles.tipoTxt}>{t(TIPOS[x])}</Text>
              </View>
            ))}
          </View>

          <View style={styles.acoes}>
            <Botao
              testID="praticar-postura"
              rotulo={t('Praticar')}
              onPress={() =>
                comConta(`/sequencia/praticar?pose=${pose.slug}`, () =>
                  router.push({ pathname: '/sequencia/praticar', params: { pose: pose.slug } }),
                )
              }
            />
            <Botao
              testID="adicionar-a-sequencia"
              secundario
              rotulo={t('Adicionar a uma sequência')}
              onPress={() => comConta(noIdioma(`/pose/${pose.slug}`), () => setAdicionando(true))}
            />
          </View>

          <View style={styles.cuidados} testID="cuidados">
            <Text style={styles.secaoTitulo} accessibilityRole="header">
              {t('Cuidados')}
            </Text>
            <Text style={styles.subrotulo}>{t('Evite ou adapte se houver')}</Text>
            {pose.contraindicacoes.map((c) => (
              <Marcador key={c}>{c}</Marcador>
            ))}
            {pose.cuidados && <Text style={[styles.paragrafo, { marginTop: 10 }]}>{pose.cuidados}</Text>}
          </View>

          <Secao titulo={t('Passo a passo')}>
            {pose.passos.map((p, i) => (
              <View key={p} style={styles.passo} accessible accessibilityLabel={t('Passo {n}: {p}', { n: i + 1, p })}>
                <View style={styles.passoNum}>
                  <Text style={styles.passoNumTxt}>{i + 1}</Text>
                </View>
                <Text style={styles.paragrafo}>{p}</Text>
              </View>
            ))}
          </Secao>

          <Secao titulo={t('O que trabalha')}>
            <Text style={styles.subrotulo}>{t('Regiões')}</Text>
            <View style={styles.chips}>
              {pose.regiao.map((r) => (
                <Chip key={r} rotulo={t(REGIOES[r])} onPress={() => filtrarPor('regiao', r)} />
              ))}
            </View>
            <Text style={[styles.subrotulo, { marginTop: 14 }]}>{t('Músculos')}</Text>
            <View style={styles.chips}>
              {pose.musculos.map((m) => (
                <Chip key={m} rotulo={t(MUSCULOS[m])} onPress={() => filtrarPor('musculo', m)} />
              ))}
            </View>
            <Text style={styles.dica}>{t('Toque num termo para ver outras posturas que o trabalham.')}</Text>
          </Secao>

          <Secao titulo={t('Benefícios')}>
            {pose.beneficios.map((b) => (
              <Marcador key={b}>{b}</Marcador>
            ))}
          </Secao>

          {pose.variacoes.length > 0 && (
            <Secao titulo={t('Variações')}>
              {pose.variacoes.map((v) =>
                v.slug ? (
                  <Pressable
                    key={v.texto}
                    onPress={() => router.push(noIdioma(`/pose/${v.slug}`) as Href)}
                    style={styles.variacaoLink}
                    accessibilityRole="link"
                  >
                    <Text style={[styles.paragrafo, styles.link]}>{v.texto}</Text>
                    <IconeSeguir corTraco={cor.acao} />
                  </Pressable>
                ) : (
                  <Marcador key={v.texto}>{v.texto}</Marcador>
                ),
              )}
            </Secao>
          )}
        </View>

        <View style={styles.coluna}>
          <AnotacaoDaPostura key={pose.slug} slug={pose.slug} />
          {ensina && (
            <View style={{ marginTop: 28 }}>
              <RelatarAjuste key={pose.slug} slug={pose.slug} />
            </View>
          )}
        </View>

        {relacionadas.length > 0 && (
          <View style={styles.relacionadas}>
            <View style={styles.coluna}>
              <Text style={styles.secaoTitulo} accessibilityRole="header">
                {t('Combina com')}
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.faixa, { paddingHorizontal: Math.max(MARGEM, (width - larguraMax) / 2 + MARGEM) }]}
            >
              {relacionadas.map((r) => (
                <TilePose key={r.slug} pose={r} largura={150} compacto />
              ))}
            </ScrollView>
          </View>
        )}
        <View style={styles.coluna}>
          <RodapeAberto caminho={`/pose/${pose.slug}`} />
        </View>
      </ScrollView>
      {adicionando && <FolhaSequencias slug={pose.slug} nome={pose.nome} onFechar={() => setAdicionando(false)} />}
    </>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={styles.secao}>
      <Text style={styles.secaoTitulo} accessibilityRole="header">
        {titulo}
      </Text>
      {children}
    </View>
  );
}

function Marcador({ children }: { children: string }) {
  return (
    <View style={styles.marcador}>
      <View style={styles.ponto} />
      <Text style={styles.paragrafo}>{children}</Text>
    </View>
  );
}

function NaoEncontrada({ topo }: { topo: number }) {
  return (
    <View style={[styles.tela, styles.coluna, { paddingTop: topo + 24, gap: 12 }]}>
      <Text style={styles.nome}>{t('Postura não encontrada')}</Text>
      <Text style={styles.paragrafo}>{t('O link pode estar desatualizado. A lista tem todas as posturas publicadas.')}</Text>
      <Pressable onPress={() => router.replace(noIdioma('/posturas') as Href)} style={styles.botao} accessibilityRole="button">
        <Text style={styles.botaoTxt}>{t('Ver todas as posturas')}</Text>
      </Pressable>
    </View>
  );
}

const styles = criarEstilos(() => ({
  tela: { flex: 1, backgroundColor: cor.papel },
  coluna: { width: '100%', maxWidth: LARGURA_TEXTO, alignSelf: 'center', paddingHorizontal: MARGEM },
  voltar: {
    width: alvo,
    height: alvo,
    borderRadius: alvo / 2,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  favorito: { width: alvo, height: alvo, borderRadius: alvo / 2 },
  arteWrap: { alignSelf: 'center', width: '100%', maxWidth: 444 },
  arte: { aspectRatio: 1, padding: 10 },
  img: { flex: 1 },
  nome: { fontFamily: fonte.nome, fontSize: tam.display, lineHeight: 42, color: cor.contorno, marginTop: 24 },
  sanscrito: { fontFamily: fonte.italico, fontSize: tam.corpo, color: cor.tinta2, marginTop: 2 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 20, marginTop: 16 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaTxt: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  acoes: { marginTop: 20, gap: 10 },
  tipos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  tipo: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, borderWidth: 1.5, borderColor: cor.borda },
  tipoTxt: { fontFamily: fonte.semi, fontSize: tam.mini, color: cor.contorno },
  secao: { marginTop: 32 },
  secaoTitulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno, marginBottom: 12 },
  subrotulo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.tinta2, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dica: { fontFamily: fonte.texto, fontSize: tam.mini, color: cor.tinta2, marginTop: 12 },
  paragrafo: { flex: 1, fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 26, color: cor.contorno },
  marcador: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  ponto: { width: 7, height: 7, borderRadius: 4, backgroundColor: cor.regata, borderWidth: 1.5, borderColor: cor.borda, marginTop: 10 },
  passo: { flexDirection: 'row', gap: 14, marginBottom: 14 },
  passoNum: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passoNumTxt: { fontFamily: fonte.nome, fontSize: tam.peq, color: cor.contorno },
  cuidados: {
    marginTop: 32,
    padding: 18,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.pele,
  },
  variacaoLink: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: alvo },
  link: { color: cor.acao, textDecorationLine: 'underline' },
  relacionadas: { marginTop: 36 },
  faixa: { gap: 14, paddingBottom: 4 },
  botao: {
    marginTop: 12,
    minHeight: 52,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: cor.acao,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  botaoTxt: { fontFamily: fonte.negrito, fontSize: tam.corpo, color: cor.inverso },
}));
