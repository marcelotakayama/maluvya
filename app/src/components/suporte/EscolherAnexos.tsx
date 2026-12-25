import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { IconeAnexo, IconeCheck, IconeFechar } from '@/components/Icones';
import { tamanhoLegivel } from '@/lib/suporte/rotulos';
import type { Anexos } from '@/lib/suporte/useAnexos';
import { alvo, cor, fonte, raio, tam, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

export function EscolherAnexos({ anexos, erro }: { anexos: Anexos; erro?: string }) {
  return (
    <View style={styles.bloco}>
      {anexos.lista.map((a) => (
        <View key={a.chave} style={styles.item} testID={`anexo-${a.status}`}>
          {a.status === 'enviando' ? (
            <ActivityIndicator color={cor.contorno} accessibilityLabel={t('Enviando')} />
          ) : a.status === 'pronto' ? (
            <IconeCheck />
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.nome} numberOfLines={1}>
              {a.nome}
            </Text>
            <Text style={a.erro ? styles.erro : styles.dica}>{a.erro ?? tamanhoLegivel(a.tamanho)}</Text>
          </View>
          <Pressable
            onPress={() => anexos.remover(a.chave)}
            style={styles.remover}
            accessibilityRole="button"
            accessibilityLabel={t('Remover {nome}', { nome: a.nome })}
          >
            <IconeFechar />
          </Pressable>
        </View>
      ))}
      {erro ? <Text style={styles.erro}>{erro}</Text> : null}
      <Pressable testID="anexar" onPress={() => void anexos.escolher()} style={styles.anexar} accessibilityRole="button">
        <IconeAnexo />
        <Text style={styles.nome}>{t('Anexar arquivos')}</Text>
      </Pressable>
      <Text style={styles.dica}>{t('Opcional. Até 5: imagem ou PDF de até 10 MB, vídeo de até 50 MB.')}</Text>
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 8 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    paddingVertical: 6,
    paddingLeft: 14,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  remover: { width: alvo, height: alvo, alignItems: 'center', justifyContent: 'center' },
  anexar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: alvo,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderStyle: 'dashed',
    borderColor: cor.borda,
  },
  nome: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  dica: { fontFamily: fonte.texto, fontSize: tam.mini, lineHeight: 19, color: cor.tinta2 },
  erro: { fontFamily: fonte.semi, fontSize: tam.mini, lineHeight: 19, color: cor.erro },
}));
