import { caminhoNoIdioma, ETIQUETA_DO_IDIOMA, IDIOMAS, NOME_DO_IDIOMA } from '@maluvya/content';
import { Link, type Href } from 'expo-router';
import { Platform, View } from 'react-native';
import { SigaOMaluvya } from '@/components/SigaOMaluvya';
import { escolherIdioma, idiomaAtual, t } from '@/lib/idioma';
import { cor, criarEstilos, fonte, tam, traco } from '@/theme/tokens';

/** Fim das páginas que abrem sem conta (web): a mesma página nos outros idiomas e as redes. `caminho`: sem o idioma. */
export function RodapeAberto({ caminho }: { caminho: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    <View style={styles.rodape} role="contentinfo" testID="rodape">
      <View style={styles.idiomas} role="navigation" aria-label={t('Idioma')}>
        {IDIOMAS.map((i) => (
          // `lang` chega ao HTML, mas falta nos tipos do Link: por isso vai espalhado.
          <Link
            key={i}
            testID={`pagina-${i}`}
            href={caminhoNoIdioma(caminho, i) as Href}
            {...{ lang: ETIQUETA_DO_IDIOMA[i] }}
            aria-current={idiomaAtual() === i ? 'true' : undefined}
            onPress={() => escolherIdioma(i)}
            style={[styles.idioma, idiomaAtual() === i && styles.atual]}
          >
            {NOME_DO_IDIOMA[i]}
          </Link>
        ))}
      </View>
      <SigaOMaluvya />
    </View>
  );
}

const styles = criarEstilos(() => ({
  rodape: { marginTop: 40, paddingTop: 24, gap: 24, borderTopWidth: traco, borderTopColor: cor.borda },
  idiomas: { flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
  idioma: { paddingVertical: 8, fontFamily: fonte.semi, fontSize: tam.peq, color: cor.acao, textDecorationLine: 'underline' },
  atual: { color: cor.contorno, textDecorationLine: 'none' },
}));
