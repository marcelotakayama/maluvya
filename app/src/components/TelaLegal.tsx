import type { DocumentoLegal } from '@maluvya/content';
import Head from 'expo-router/head';
import { StyleSheet, Text, View } from 'react-native';
import { TelaConta } from '@/components/conta/Formulario';
import { cor, fonte, tam } from '@/theme/tokens';

/** E-mail público de contato; a versão de produção não é montada sem ele (app/producao.js). */
const CONTATO = process.env.EXPO_PUBLIC_CONTATO_EMAIL || '(contato ainda não definido nesta versão de teste)';

/** Termos e Política: abertos a todos, sem login. */
export function TelaLegal({ documento }: { documento: DocumentoLegal }) {
  const [ano, mes, dia] = documento.versao.split('-');
  return (
    <>
      <Head>
        <title>{`${documento.titulo} · Maluvya`}</title>
      </Head>
      <TelaConta titulo={documento.titulo} apoio={`Versão de ${dia}/${mes}/${ano}.`}>
        {documento.secoes.map((s) => (
          <View key={s.titulo} style={styles.secao}>
            <Text style={styles.titulo} accessibilityRole="header">
              {s.titulo}
            </Text>
            {s.paragrafos.map((p) => (
              <Text key={p} style={styles.paragrafo} selectable>
                {p.replaceAll('{contato}', CONTATO)}
              </Text>
            ))}
          </View>
        ))}
      </TelaConta>
    </>
  );
}

const styles = StyleSheet.create({
  secao: { gap: 10 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  paragrafo: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 26, color: cor.contorno },
});
