import {
  diaDe,
  filtroDoObjetivo,
  OBJETIVOS,
  objetivosEmOrdem,
  paramsDosFiltros,
  posturaDoDia,
  posturasDoObjetivo,
  prontasDoObjetivo,
  resumoDaSequencia,
  type Objetivo,
} from '@maluvya/content';
import type { ItemSequencia } from '@maluvya/contrato';
import { router, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip } from '@/components/Chip';
import { BotaoConta } from '@/components/conta/BotaoConta';
import { Botao, Link } from '@/components/conta/Formulario';
import { Semana } from '@/components/historico/Semana';
import { IconeSeguir, IconeTocar } from '@/components/Icones';
import { PrimeiroAcesso } from '@/components/inicio/PrimeiroAcesso';
import { CartaoPronta } from '@/components/sequencias/CartaoPronta';
import { MiniaturaPose } from '@/components/sequencias/MiniaturaPose';
import { SigaOMaluvya } from '@/components/SigaOMaluvya';
import { TilePose } from '@/components/TilePose';
import { catalogo, poseDoSlug } from '@/lib/catalogo';
import { usePreferencias } from '@/lib/conta/usePreferencias';
import { useHistorico } from '@/lib/HistoricoProvider';
import { telaDePraticar } from '@/lib/sequencias/abrirPratica';
import { useProntas } from '@/lib/sequencias/ProntasProvider';
import { useSequencias } from '@/lib/sequencias/SequenciasProvider';
import { useLargura } from '@/lib/useLargura';
import { cor, criarEstilos, fonte, larguraMax, raio, tam, traco } from '@/theme/tokens';
import { t } from '@/lib/idioma';

const MARGEM = 20;

/** O que fazer hoje: o objetivo, a última sequência, a semana e uma postura. */
export default function Inicio() {
  const insets = useSafeAreaInsets();
  const preferencias = usePreferencias();
  const [objetivo, setObjetivo] = useState<Objetivo | null>(null);
  const hoje = diaDe(new Date());
  return (
    <>
      <Head>
        <title>{t('Início · Maluvya')}</title>
      </Head>
      <ScrollView
        style={styles.tela}
        contentContainerStyle={[styles.conteudo, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }]}
      >
        <View style={styles.topo}>
          <Text style={styles.marca} accessibilityRole="header">
            Maluvya
          </Text>
          <BotaoConta />
        </View>

        {preferencias.perguntas ? (
          <View style={styles.secao}>
            <Text style={styles.titulo} accessibilityRole="header">
              {t('O que você quer hoje?')}
            </Text>
            <View style={styles.opcoes}>
              {objetivosEmOrdem(preferencias).map((o) => (
                <Chip
                  key={o}
                  testID={`quero-${o}`}
                  rotulo={t(OBJETIVOS[o].rotulo)}
                  selecionado={objetivo === o}
                  onPress={() => setObjetivo(objetivo === o ? null : o)}
                />
              ))}
            </View>
            {objetivo && <ParaObjetivo key={objetivo} objetivo={objetivo} minutos={preferencias.tempo ?? null} />}
          </View>
        ) : (
          <PrimeiroAcesso />
        )}

        <Continuar />
        <MinhaSemana hoje={hoje} />
        <PosturaDeHoje hoje={hoje} objetivos={preferencias.objetivos} />
        <SigaOMaluvya />
      </ScrollView>
    </>
  );
}

function ParaObjetivo({ objetivo, minutos }: { objetivo: Objetivo; minutos: number | null }) {
  const { dados } = useProntas();
  const prontas = prontasDoObjetivo(dados?.prontas ?? [], objetivo, poseDoSlug, minutos).slice(0, 3);
  const poses = posturasDoObjetivo(catalogo.poses, objetivo);
  return (
    <View style={styles.secao} testID="para-objetivo">
      {prontas.map((s) => (
        <CartaoPronta key={s.id} pronta={s} />
      ))}
      <Faixa>
        {poses.slice(0, 8).map((p) => (
          <TilePose key={p.slug} pose={p} largura={150} compacto />
        ))}
      </Faixa>
      <Botao
        testID="ver-todas"
        secundario
        rotulo={poses.length === 1 ? t('Ver na lista de posturas') : t('Ver as {n} posturas', { n: poses.length })}
        onPress={() => router.navigate({ pathname: '/posturas', params: paramsDosFiltros(filtroDoObjetivo(objetivo), '') })}
      />
    </View>
  );
}

/** Faixa que rola para o lado e vai até a borda da tela. */
function Faixa({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.faixa} contentContainerStyle={styles.faixaConteudo}>
      {children}
    </ScrollView>
  );
}

type Retomar = { nome: string; itens: ItemSequencia[]; descanso: number | null; praticar: Href };

/** A última praticada, se há histórico; senão, a última que a pessoa mexeu. */
function useRetomar(): Retomar | null {
  const { estado } = useSequencias();
  const { dados } = useProntas();
  const { recurso } = useHistorico();
  const minhas = estado.status === 'pronto' ? estado.lista : [];
  for (const { tipo, alvo } of recurso.dados?.recentes ?? []) {
    const s = tipo === 'sequencia' ? minhas.find((x) => x.id === alvo) : dados?.prontas.find((x) => tipo === 'pronta' && x.id === alvo);
    if (s) return { ...s, praticar: telaDePraticar(tipo, alvo) };
  }
  const ultima = minhas[0];
  return ultima ? { ...ultima, praticar: telaDePraticar('sequencia', ultima.id) } : null;
}

function Continuar() {
  const s = useRetomar();
  if (!s) return null;
  return (
    <View style={styles.secao}>
      <Text style={styles.titulo} accessibilityRole="header">
        {t('Sua última sequência')}
      </Text>
      <Pressable
        testID="retomar"
        onPress={() => router.push(s.praticar)}
        style={({ pressed }) => [styles.cartao, styles.linha, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel={t('Praticar {nome}', { nome: s.nome })}
      >
        <MiniaturaPose slug={s.itens[0]?.pose ?? ''} tamanho={56} />
        <View style={{ flex: 1 }}>
          <Text style={styles.nome} numberOfLines={2}>
            {s.nome}
          </Text>
          <Text style={styles.apoio}>{resumoDaSequencia(s.itens, s.descanso, t)}</Text>
        </View>
        <View style={styles.tocar}>
          <IconeTocar corTraco={cor.inverso} />
        </View>
      </Pressable>
    </View>
  );
}

function MinhaSemana({ hoje }: { hoje: string }) {
  const { ligado, recurso } = useHistorico();
  const { meta } = usePreferencias();
  if (!ligado) return null;
  return (
    <View style={styles.cartao}>
      <Pressable
        testID="ir-historico"
        onPress={() => router.push('/historico')}
        style={({ pressed }) => [{ gap: 12 }, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityHint={t('Abre o calendário das suas práticas')}
      >
        <Semana dias={recurso.dados?.dias ?? []} hoje={hoje} />
        <View style={styles.linha}>
          <Text style={styles.link}>{t('Ver o calendário')}</Text>
          <IconeSeguir corTraco={cor.acao} />
        </View>
      </Pressable>
      {meta ? null : (
        <Link testID="definir-meta" alinhado rotulo={t('Definir uma meta da semana')} onPress={() => router.push('/conta/preferencias')} />
      )}
    </View>
  );
}

function PosturaDeHoje({ hoje, objetivos }: { hoje: string; objetivos?: Objetivo[] }) {
  const largura = useLargura();
  const pose = posturaDoDia(catalogo.poses, hoje, objetivos);
  if (!pose) return null;
  return (
    <View style={styles.secao}>
      <Text style={styles.titulo} accessibilityRole="header">
        {t('Uma postura para hoje')}
      </Text>
      <TilePose pose={pose} largura={largura < 420 ? '100%' : 340} />
    </View>
  );
}

const styles = criarEstilos(() => ({
  tela: { flex: 1, backgroundColor: cor.papel },
  conteudo: { width: '100%', maxWidth: larguraMax, alignSelf: 'center', paddingHorizontal: MARGEM, gap: 30 },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  marca: { fontFamily: fonte.nome, fontSize: 40, lineHeight: 48, color: cor.contorno },
  secao: { gap: 14 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, lineHeight: 28, color: cor.contorno },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  faixa: { marginHorizontal: -MARGEM, flexGrow: 0 },
  faixaConteudo: { gap: 14, paddingHorizontal: MARGEM, paddingBottom: 4 },
  cartao: {
    padding: 16,
    gap: 12,
    width: '100%',
    maxWidth: 640,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nome: { fontFamily: fonte.nome, fontSize: tam.corpo, lineHeight: 24, color: cor.contorno },
  apoio: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.tinta2 },
  tocar: { width: 48, height: 48, borderRadius: 24, backgroundColor: cor.acao, alignItems: 'center', justifyContent: 'center' },
  link: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.acao },
}));
