import { MUSCULOS, POSICOES, REGIOES, TIPOS, type Pose } from '@maluvya/content';
import { reservaImagem } from '@/lib/imagens';
import { ImagemPose } from '@/components/ImagemPose';
import { router, useLocalSearchParams } from 'expo-router';
import Head from 'expo-router/head';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { cabecalho } from '@/lib/site';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLargura } from '@/lib/useLargura';
import { Adesivo } from '@/components/Adesivo';
import { Botao, Link } from '@/components/conta/Formulario';
import { FolhaSequencias } from '@/components/sequencias/FolhaSequencias';
import { useComConta } from '@/lib/conta/useComConta';
import { BotaoFavorito } from '@/components/BotaoFavorito';
import { Chip } from '@/components/Chip';
import { IconePosicao, IconeSeguir, IconeVoltar } from '@/components/Icones';
import { TilePose } from '@/components/TilePose';
import { catalogo, poseDoSlug } from '@/lib/catalogo';
import { alvo, cor, fonte, larguraMax, raio, tam, tomDoTipo, traco, criarEstilos } from '@/theme/tokens';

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

const tituloDa = (pose: Pose) => `${pose.nome}: passo a passo | Maluvya`;

export const generateMetadata: GenerateMetadataFunction = async (_pedido, params) => {
  const pose = poseDoSlug(String(params.slug));
  if (!pose) return { title: 'Postura não encontrada | Maluvya' };
  return cabecalho({
    titulo: tituloDa(pose),
    descricao: `${pose.nome}${pose.sanscrito ? ` (${pose.sanscrito})` : ''}: passo a passo, músculos trabalhados e cuidados.`,
    caminho: `/pose/${pose.slug}`,
    imagem: capaDaPose(pose.slug),
  });
};

const MARGEM = 20;
const LARGURA_TEXTO = 680;

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/posturas');
}

/** Toque num músculo ou região: volta para a lista já filtrada por ele. */
function filtrarPor(faceta: 'musculo' | 'regiao', valor: string) {
  router.navigate({ pathname: '/posturas', params: { [faceta]: valor } });
}

export default function DetalhePose() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const pose = poseDoSlug(slug);
  const insets = useSafeAreaInsets();
  const width = useLargura();
  const comConta = useComConta();
  const [adicionando, setAdicionando] = useState(false);

  if (!pose) return <NaoEncontrada topo={insets.top} />;

  const temImagem = !!reservaImagem(pose.slug, 'full');
  const tom = tomDoTipo[pose.tipo[0] ?? 'alongamento'];
  const relacionadas = pose.relacionadas.map(poseDoSlug).filter((p): p is Pose => !!p);

  return (
    <>
      <Head>
        <title>{tituloDa(pose)}</title>
      </Head>
      <ScrollView style={styles.tela} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48 }}>
        <View style={styles.coluna}>
          <View style={styles.topo}>
            <Pressable
              testID="voltar"
              onPress={voltar}
              style={styles.voltar}
              accessibilityRole="button"
              accessibilityLabel="Voltar para a lista"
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
            <View style={styles.metaItem} accessible accessibilityLabel={`Posição: ${POSICOES[pose.posicao]}`}>
              <IconePosicao />
              <Text style={styles.metaTxt}>{POSICOES[pose.posicao]}</Text>
            </View>
          </View>
          <View style={styles.tipos}>
            {pose.tipo.map((t) => (
              <View key={t} style={[styles.tipo, { backgroundColor: tomDoTipo[t] }]}>
                <Text style={styles.tipoTxt}>{TIPOS[t]}</Text>
              </View>
            ))}
          </View>

          <View style={styles.acoes}>
            <Botao
              testID="praticar-postura"
              rotulo="Praticar"
              onPress={() =>
                comConta(`/sequencia/praticar?pose=${pose.slug}`, () =>
                  router.push({ pathname: '/sequencia/praticar', params: { pose: pose.slug } }),
                )
              }
            />
            <Botao
              testID="adicionar-a-sequencia"
              secundario
              rotulo="Adicionar a uma sequência"
              onPress={() => comConta(`/pose/${pose.slug}`, () => setAdicionando(true))}
            />
          </View>

          <View style={styles.cuidados} testID="cuidados">
            <Text style={styles.secaoTitulo} accessibilityRole="header">
              Cuidados
            </Text>
            <Text style={styles.subrotulo}>Evite ou adapte se houver</Text>
            {pose.contraindicacoes.map((c) => (
              <Marcador key={c}>{c}</Marcador>
            ))}
            {pose.cuidados && <Text style={[styles.paragrafo, { marginTop: 10 }]}>{pose.cuidados}</Text>}
          </View>

          <Secao titulo="Passo a passo">
            {pose.passos.map((p, i) => (
              <View key={p} style={styles.passo} accessible accessibilityLabel={`Passo ${i + 1}: ${p}`}>
                <View style={styles.passoNum}>
                  <Text style={styles.passoNumTxt}>{i + 1}</Text>
                </View>
                <Text style={styles.paragrafo}>{p}</Text>
              </View>
            ))}
          </Secao>

          <Secao titulo="O que trabalha">
            <Text style={styles.subrotulo}>Regiões</Text>
            <View style={styles.chips}>
              {pose.regiao.map((r) => (
                <Chip key={r} rotulo={REGIOES[r]} onPress={() => filtrarPor('regiao', r)} />
              ))}
            </View>
            <Text style={[styles.subrotulo, { marginTop: 14 }]}>Músculos</Text>
            <View style={styles.chips}>
              {pose.musculos.map((m) => (
                <Chip key={m} rotulo={MUSCULOS[m]} onPress={() => filtrarPor('musculo', m)} />
              ))}
            </View>
            <Text style={styles.dica}>Toque num termo para ver outras posturas que o trabalham.</Text>
          </Secao>

          <Secao titulo="Benefícios">
            {pose.beneficios.map((b) => (
              <Marcador key={b}>{b}</Marcador>
            ))}
          </Secao>

          {pose.variacoes.length > 0 && (
            <Secao titulo="Variações">
              {pose.variacoes.map((v) =>
                v.slug ? (
                  <Pressable
                    key={v.texto}
                    onPress={() => router.push({ pathname: '/pose/[slug]', params: { slug: v.slug as string } })}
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

        <View style={[styles.coluna, { marginTop: 28 }]}>
          <Link
            testID="sugerir-ajuste"
            rotulo="Viu algo errado? Sugira um ajuste"
            onPress={() =>
              comConta(`/pose/${pose.slug}`, () =>
                router.push({ pathname: '/suporte/novo', params: { categoria: 'conteudo', assunto: `Ajuste na postura ${pose.nome}` } }),
              )
            }
          />
        </View>

        {relacionadas.length > 0 && (
          <View style={styles.relacionadas}>
            <View style={styles.coluna}>
              <Text style={styles.secaoTitulo} accessibilityRole="header">
                Combina com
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
      <Text style={styles.nome}>Postura não encontrada</Text>
      <Text style={styles.paragrafo}>O link pode estar desatualizado. A lista tem todas as posturas publicadas.</Text>
      <Pressable onPress={() => router.replace('/posturas')} style={styles.botao} accessibilityRole="button">
        <Text style={styles.botaoTxt}>Ver todas as posturas</Text>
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
