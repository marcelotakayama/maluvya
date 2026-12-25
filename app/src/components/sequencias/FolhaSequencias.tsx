import { resumoDaSequencia, tempoComum } from '@maluvya/content';
import type { Sequencia } from '@maluvya/contrato';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Aviso, Botao, Link } from '@/components/conta/Formulario';
import { IconeMais } from '@/components/Icones';
import { useEnvio } from '@/lib/conta/useEnvio';
import { itemDaPose } from '@/lib/sequencias/rotulos';
import { useSequencias } from '@/lib/sequencias/SequenciasProvider';
import { cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** Põe a postura no fim de uma sequência da pessoa, ou começa outra com ela. */
export function FolhaSequencias({ slug, nome, onFechar }: { slug: string; nome: string; onFechar: () => void }) {
  const insets = useSafeAreaInsets();
  const { estado, salvar } = useSequencias();
  const { erros, aviso, ocupado, enviar } = useEnvio();
  const [posta, setPosta] = useState<Sequencia | null>(null);
  const erro = aviso ?? Object.values(erros)[0];

  async function por(s: Sequencia) {
    const comum = tempoComum(s.itens);
    const itens = [...s.itens, itemDaPose(slug, comum === 'varia' ? null : comum)];
    if (await enviar(() => salvar({ id: s.id, nome: s.nome, itens, descanso: s.descanso }))) setPosta(s);
  }
  const abrir = (ir: () => void) => {
    onFechar();
    ir();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onFechar} statusBarTranslucent>
      <Pressable style={styles.fundo} onPress={onFechar} accessibilityRole="button" accessibilityLabel={t('Fechar')} />
      <Animated.View entering={SlideInDown.duration(240)} style={styles.folha} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 20 }]}>
          <Text style={styles.titulo} accessibilityRole="header">
            {posta ? t('Adicionada') : t('Adicionar a uma sequência')}
          </Text>
          {posta ? (
            <>
              <Text testID="postura-adicionada" style={styles.texto}>
                {t('{nome} entrou no fim de "{nome2}".', { nome, nome2: posta.nome })}
              </Text>
              <Botao
                rotulo={t('Abrir a sequência')}
                onPress={() => abrir(() => router.push({ pathname: '/sequencia', params: { id: posta.id } }))}
              />
              <Link rotulo={t('Continuar aqui')} onPress={onFechar} />
            </>
          ) : (
            <>
              {erro ? <Aviso texto={erro} /> : null}
              <Botao
                testID="nova-com-postura"
                rotulo={t('Nova sequência com esta postura')}
                onPress={() => abrir(() => router.push({ pathname: '/sequencia/editar', params: { pose: slug } }))}
              />
              {estado.status === 'carregando' && <ActivityIndicator color={cor.contorno} accessibilityLabel={t('Carregando')} />}
              {estado.status === 'pronto' &&
                estado.lista.map((s) => (
                  <Pressable
                    key={s.id}
                    testID="por-na-sequencia"
                    onPress={ocupado ? undefined : () => void por(s)}
                    style={({ pressed }) => [styles.linha, (pressed || ocupado) && { opacity: 0.7 }]}
                    accessibilityRole="button"
                    aria-disabled={ocupado}
                    accessibilityLabel={t('Adicionar a {nome}', { nome: s.nome })}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.nome} numberOfLines={2}>
                        {s.nome}
                      </Text>
                      <Text style={styles.resumo}>{resumoDaSequencia(s.itens, s.descanso, t)}</Text>
                    </View>
                    <IconeMais />
                  </Pressable>
                ))}
            </>
          )}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = criarEstilos(() => ({
  fundo: { ...StyleSheet.absoluteFill, backgroundColor: cor.veu },
  folha: {
    marginTop: 'auto',
    width: '100%',
    maxWidth: 560,
    maxHeight: '80%',
    alignSelf: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: traco,
    borderBottomWidth: 0,
    borderColor: cor.borda,
    backgroundColor: cor.papel,
  },
  conteudo: { padding: 22, gap: 12 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno, textAlign: 'center' },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 25, color: cor.contorno, textAlign: 'center' },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  nome: { fontFamily: fonte.semi, fontSize: tam.corpo, lineHeight: 22, color: cor.contorno },
  resumo: { fontFamily: fonte.texto, fontSize: tam.peq, color: cor.tinta2 },
}));
