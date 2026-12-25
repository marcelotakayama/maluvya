import type { Anexo, MensagemChamado } from '@maluvya/contrato';
import { Image } from 'expo-image';
import { Linking, Pressable, Text, View } from 'react-native';
import { IconeAnexo } from '@/components/Icones';
import { quando, tamanhoLegivel } from '@/lib/suporte/rotulos';
import { alvo, cor, fonte, raio, tam, traco, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

type Mensagem = MensagemChamado & { interna?: boolean; autor?: string | null };

/** A conversa de um chamado. `eu`: de que lado está quem lê. */
export function Conversa({ mensagens, eu }: { mensagens: Mensagem[]; eu: 'pessoa' | 'atendimento' }) {
  return (
    <View style={styles.lista}>
      {mensagens.map((m) => {
        const minha = m.doAtendimento === (eu === 'atendimento');
        const quem = eu === 'pessoa' ? (m.doAtendimento ? t('Atendimento Maluvya') : t('Você')) : (m.autor ?? t('Conta excluída'));
        return (
          <View
            key={m.id}
            testID={m.interna ? 'nota-interna' : 'mensagem'}
            style={[styles.balao, minha ? styles.minha : styles.outra, m.interna && styles.interna]}
          >
            <Text style={styles.quem}>
              {m.interna ? t('Nota interna · {quem}', { quem }) : quem}
              <Text style={styles.data}>{`  ${quando(m.em)}`}</Text>
            </Text>
            <Text style={styles.texto} selectable>
              {m.texto}
            </Text>
            {m.anexos.map((a) => (
              <AnexoDaMensagem key={a.id} anexo={a} />
            ))}
          </View>
        );
      })}
    </View>
  );
}

function AnexoDaMensagem({ anexo: a }: { anexo: Anexo }) {
  const { url } = a;
  if (!url) return <Text style={styles.data}>{t('{nome} (indisponível agora)', { nome: a.nome })}</Text>;
  const abrir = () => void Linking.openURL(url);
  if (a.tipo.startsWith('image/')) {
    return (
      <Pressable
        testID="anexo-imagem"
        onPress={abrir}
        accessibilityRole="imagebutton"
        accessibilityLabel={t('Abrir a imagem {nome}', { nome: a.nome })}
      >
        {/* O endereço muda a cada carga, mas o arquivo é o mesmo. Só na memória: nada fica no aparelho depois de sair. */}
        <Image
          source={{ uri: url, cacheKey: a.id }}
          cachePolicy="memory"
          style={styles.imagem}
          contentFit="contain"
          accessibilityLabel=""
          recyclingKey={a.id}
        />
      </Pressable>
    );
  }
  return (
    <Pressable
      testID="anexo-arquivo"
      onPress={abrir}
      style={styles.arquivo}
      accessibilityRole="link"
      accessibilityLabel={t('Abrir {nome}', { nome: a.nome })}
    >
      <IconeAnexo />
      <Text style={styles.arquivoNome} numberOfLines={1}>
        {a.nome}
      </Text>
      <Text style={styles.data}>{tamanhoLegivel(a.tamanho)}</Text>
    </Pressable>
  );
}

const styles = criarEstilos(() => ({
  lista: { gap: 12 },
  balao: {
    maxWidth: '92%',
    padding: 14,
    gap: 8,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  minha: { alignSelf: 'flex-end', backgroundColor: cor.azulClaro },
  outra: { alignSelf: 'flex-start' },
  interna: { backgroundColor: cor.pele, borderStyle: 'dashed' },
  quem: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.contorno },
  data: { fontFamily: fonte.texto, fontSize: tam.mini, color: cor.tinta2 },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.contorno },
  imagem: { width: 240, maxWidth: '100%', height: 180, borderRadius: 10, backgroundColor: cor.papel },
  arquivo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: alvo,
    paddingHorizontal: 12,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.papel,
  },
  arquivoNome: { flexShrink: 1, fontFamily: fonte.semi, fontSize: tam.peq, color: cor.acao, textDecorationLine: 'underline' },
}));
