import type { ItemSequencia } from '@maluvya/contrato';
import { router, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { IconeSeguir } from '@/components/Icones';
import { MiniaturaPose } from '@/components/sequencias/MiniaturaPose';
import { rotuloDoTempo } from '@/lib/sequencias/rotulos';
import { poseDoSlug } from '@/lib/catalogo';
import { cor, fonte, raio, tam, traco, criarEstilos } from '@/theme/tokens';
import { noIdioma, t } from '@/lib/idioma';

/** As posturas de uma sequência, na ordem. Tocar abre o passo a passo. */
export function ListaItens({ itens }: { itens: ItemSequencia[] }) {
  return (
    <View style={styles.lista}>
      {itens.map((item, n) => {
        const pose = poseDoSlug(item.pose);
        return (
          <Pressable
            key={n}
            testID={`item-${n}`}
            disabled={!pose}
            onPress={() => router.push(noIdioma(`/pose/${item.pose}`) as Href)}
            style={styles.item}
            accessibilityRole="link"
            accessibilityHint={t('Abre o passo a passo')}
          >
            <Text style={styles.numero}>{n + 1}</Text>
            <MiniaturaPose slug={item.pose} tamanho={56} />
            <View style={styles.itemTexto}>
              <Text style={styles.nome} numberOfLines={2}>
                {pose?.nome ?? t('Postura indisponível nesta versão do app')}
              </Text>
              {(item.duracao !== null || item.lados) && <Text style={styles.tempo}>{rotuloDoTempo(item)}</Text>}
            </View>
            {pose && <IconeSeguir />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = criarEstilos(() => ({
  lista: { marginVertical: 22, gap: 10 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 72,
    padding: 8,
    paddingRight: 12,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  numero: { minWidth: 24, fontFamily: fonte.nome, fontSize: tam.corpo, color: cor.tinta2, textAlign: 'center' },
  itemTexto: { flex: 1, gap: 2 },
  nome: { fontFamily: fonte.semi, fontSize: tam.corpo, lineHeight: 22, color: cor.contorno },
  tempo: { fontFamily: fonte.texto, fontSize: tam.peq, color: cor.tinta2 },
}));
