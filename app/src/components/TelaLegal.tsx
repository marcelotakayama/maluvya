import type { DocumentoLegal } from '@maluvya/content';
import { Text, View } from 'react-native';
import { Aviso, TelaConta } from '@/components/conta/Formulario';
import { localeDaTela, t } from '@/lib/idioma';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';

/** E-mail público de contato; a versão de produção não é montada sem ele (app/producao.js). */
const CONTATO = process.env.EXPO_PUBLIC_CONTATO_EMAIL || null;

/** Termos e Política: abertos a todos, sem login. */
export function TelaLegal({ documento }: { documento: DocumentoLegal }) {
  return (
    <>
      <TelaConta
        titulo={documento.titulo}
        apoio={t('Versão de {data}.', { data: new Date(`${documento.versao}T12:00`).toLocaleDateString(localeDaTela()) })}
      >
        {documento.aviso ? <Aviso tipo="info" texto={documento.aviso} /> : null}
        {documento.secoes.map((s) => (
          <View key={s.titulo} style={styles.secao}>
            <Text style={styles.titulo} accessibilityRole="header">
              {s.titulo}
            </Text>
            {s.paragrafos.map((p) => (
              <Text key={p} style={styles.paragrafo} selectable>
                {p.replaceAll('{contato}', CONTATO ?? t('(contato ainda não definido nesta versão de teste)'))}
              </Text>
            ))}
          </View>
        ))}
      </TelaConta>
    </>
  );
}

const styles = criarEstilos(() => ({
  secao: { gap: 10 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  paragrafo: { fontFamily: fonte.texto, fontSize: tam.corpo, lineHeight: 26, color: cor.contorno },
}));
