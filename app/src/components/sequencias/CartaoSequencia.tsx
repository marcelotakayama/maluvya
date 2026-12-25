import { resumoDaSequencia } from '@maluvya/content';
import type { ItemSequencia } from '@maluvya/contrato';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Adesivo } from '@/components/Adesivo';
import { BotaoFavorito } from '@/components/BotaoFavorito';
import { IconeTocar } from '@/components/Icones';
import { MiniaturaPose } from '@/components/sequencias/MiniaturaPose';
import { cor, fonte, raio, sombra, tam, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

interface Props {
  sequencia: { nome: string; itens: ItemSequencia[]; descanso: number | null };
  /** Uma linha a mais, como o autor ou a descrição. */
  detalhe?: string;
  /** Selos no topo do cartão. */
  topo?: ReactNode;
  abrir: () => void;
  /** Id da sequência pronta, para mostrar o coração. */
  favorito?: string;
  /** Sem isso, o cartão não tem o botão de iniciar. */
  iniciar?: () => void;
  testID: string;
}

export function CartaoSequencia({ sequencia: s, detalhe, topo, favorito, abrir, iniciar, testID }: Props) {
  const resumo = resumoDaSequencia(s.itens, s.descanso, t);
  const resto = s.itens.length - 4;
  return (
    <View>
      <Adesivo
        testID={testID}
        raio={raio.tile}
        face={styles.cartao}
        onPress={abrir}
        accessibilityLabel={`${s.nome}. ${resumo}.${detalhe ? ` ${detalhe}` : ''}`}
        accessibilityHint={t('Abre a sequência')}
      >
        {topo}
        <Text style={[styles.nome, favorito !== undefined && styles.comCoracao]} numberOfLines={2}>
          {s.nome}
        </Text>
        <Text style={styles.resumo}>{resumo}</Text>
        {detalhe ? (
          <Text style={styles.detalhe} numberOfLines={2}>
            {detalhe}
          </Text>
        ) : null}
        <View style={styles.miniaturas}>
          {s.itens.slice(0, 4).map((i, n) => (
            <MiniaturaPose key={n} slug={i.pose} tamanho={48} />
          ))}
          {resto > 0 && <Text style={styles.resto}>{`+${resto}`}</Text>}
        </View>
      </Adesivo>
      {/* Irmão do cartão, não filho: botão dentro de botão quebra o leitor de tela e a web. */}
      {favorito !== undefined && <BotaoFavorito tipo="pronta" id={favorito} nome={s.nome} style={styles.favorito} />}
      {iniciar && (
        <Pressable
          testID="iniciar-direto"
          style={({ pressed }) => [styles.tocar, pressed && { opacity: 0.85 }]}
          onPress={iniciar}
          accessibilityRole="button"
          accessibilityLabel={t('Iniciar {nome}', { nome: s.nome })}
        >
          <IconeTocar corTraco={cor.inverso} tamanho={28} />
        </Pressable>
      )}
    </View>
  );
}

const styles = criarEstilos(() => ({
  cartao: { padding: 16, gap: 4 },
  nome: { fontFamily: fonte.nome, fontSize: tam.sub, lineHeight: 28, color: cor.contorno },
  resumo: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.tinta2 },
  detalhe: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.contorno },
  miniaturas: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  resto: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.tinta2, marginLeft: 4 },
  comCoracao: { paddingRight: 48, minHeight: 34 },
  favorito: { position: 'absolute', top: 10, right: 10 + sombra },
  tocar: {
    position: 'absolute',
    right: 16 + sombra,
    bottom: 16 + sombra,
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.acao,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
