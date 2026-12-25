import { TIPOS, type Pose } from '@maluvya/content';
import { fonteImagem } from '@/lib/imagens';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Text, View, type DimensionValue } from 'react-native';
import { Adesivo } from '@/components/Adesivo';
import { BotaoFavorito } from '@/components/BotaoFavorito';
import { cor, fonte, raio, sombra, tam, tomDoTipo, traco, criarEstilos } from '@/theme/tokens';
import { noIdioma, t } from '@/lib/idioma';

interface Props {
  pose: Pose;
  largura: DimensionValue;
  /** Versão menor, para a faixa de relacionadas, sem o coração. */
  compacto?: boolean;
}

export function TilePose({ pose, largura, compacto }: Props) {
  const img = fonteImagem(pose.slug, 'card');
  const tom = tomDoTipo[pose.tipo[0] ?? 'alongamento'];
  const tipos = pose.tipo.map((x) => t(TIPOS[x])).join(t(' e '));

  return (
    <View style={{ width: largura }}>
      <Adesivo
        testID={`tile-${pose.slug}`}
        raio={raio.tile}
        onPress={() => router.push(noIdioma(`/pose/${pose.slug}`) as Href)}
        accessibilityRole="link"
        accessibilityLabel={[pose.nome, !compacto && pose.sanscrito, tipos].filter(Boolean).join('. ')}
        accessibilityHint={t('Abre o passo a passo')}
      >
        <View style={[styles.arte, { backgroundColor: tom }]}>
          {img && <Image source={img} style={styles.img} contentFit="contain" transition={120} accessible={false} accessibilityLabel="" />}
        </View>
        <View style={[styles.legenda, compacto && styles.legendaCompacta]}>
          <Text style={[styles.nome, compacto && styles.nomeCompacto]} numberOfLines={2}>
            {pose.nome}
          </Text>
          {/* Linha do sânscrito sempre presente (vazia quando não há), para todos os cards terem a mesma altura. */}
          {!compacto && (
            <Text style={styles.sanscrito} numberOfLines={1} importantForAccessibility={pose.sanscrito ? 'auto' : 'no-hide-descendants'}>
              {pose.sanscrito ?? '\u00A0'}
            </Text>
          )}
        </View>
      </Adesivo>
      {!compacto && <BotaoFavorito tipo="postura" id={pose.slug} nome={pose.nome} style={styles.favorito} />}
    </View>
  );
}

const styles = criarEstilos(() => ({
  arte: { aspectRatio: 1, padding: 6, borderBottomWidth: traco, borderBottomColor: cor.borda },
  img: { flex: 1 },
  favorito: { position: 'absolute', top: 8, right: 8 + sombra },
  legenda: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 2 },
  legendaCompacta: { paddingVertical: 8 },
  // Nome reserva sempre duas linhas: nomes curtos e longos dão cards da mesma altura.
  nome: { fontFamily: fonte.nome, fontSize: tam.corpo, lineHeight: 22, minHeight: 22 * 2, color: cor.contorno },
  nomeCompacto: { fontSize: tam.peq, lineHeight: 19, minHeight: 19 * 2 },
  sanscrito: { fontFamily: fonte.italico, fontSize: tam.mini, color: cor.tinta2 },
}));
