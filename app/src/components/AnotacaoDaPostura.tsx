import { useState } from 'react';
import { Text, View } from 'react-native';
import { Aviso, Botao, CampoTexto, Link } from '@/components/conta/Formulario';
import { useAnotacoes } from '@/lib/AnotacoesProvider';
import { useEnvio } from '@/lib/conta/useEnvio';
import { t } from '@/lib/idioma';
import { cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';

/** O que a pessoa quer lembrar nesta postura. Só ela vê. */
export function AnotacaoDaPostura({ slug }: { slug: string }) {
  const { carregadas, anotacao, salvar } = useAnotacoes();
  const { erros, aviso, ocupado, enviar, limparErro } = useEnvio();
  const atual = anotacao(slug);
  const [texto, setTexto] = useState<string | null>(null);
  const guardar = async (novo: string) => {
    if (await enviar(() => salvar({ pose: slug, texto: novo }))) setTexto(null);
  };
  if (!carregadas) return null;
  return (
    <View style={styles.bloco} testID="anotacao">
      <Text style={styles.titulo} accessibilityRole="header">
        {t('Suas anotações')}
      </Text>
      {texto === null ? (
        <>
          {atual ? (
            <Text testID="texto-anotado" style={styles.texto}>
              {atual}
            </Text>
          ) : (
            <Text style={styles.dica}>{t('Anote o que ajuda você nesta postura. Só você vê.')}</Text>
          )}
          <Link
            testID="anotar"
            alinhado
            rotulo={atual ? t('Editar a anotação') : t('Escrever uma anotação')}
            onPress={() => setTexto(atual)}
          />
        </>
      ) : (
        <>
          <CampoTexto
            testID="campo-anotacao"
            rotulo={t('Anotação')}
            dica={t('Até 500 caracteres. Só você vê.')}
            value={texto}
            onChangeText={(novo) => {
              setTexto(novo);
              limparErro('texto');
            }}
            erro={erros.texto}
            maxLength={500}
          />
          {aviso ? <Aviso texto={aviso} /> : null}
          <Botao testID="salvar-anotacao" rotulo={t('Salvar a anotação')} ocupado={ocupado} onPress={() => void guardar(texto)} />
          {atual ? <Link testID="apagar-anotacao" rotulo={t('Apagar a anotação')} onPress={() => void guardar('')} /> : null}
          <Link testID="cancelar-anotacao" rotulo={t('Cancelar')} onPress={() => setTexto(null)} />
        </>
      )}
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: {
    gap: 10,
    marginTop: 28,
    padding: 18,
    borderRadius: raio.bloco,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
  },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  texto: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 26, color: cor.contorno },
  dica: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2 },
}));
