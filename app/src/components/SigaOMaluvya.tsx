import { Link } from 'expo-router';
import { Text, View } from 'react-native';
import { t } from '@/lib/idioma';
import { ARROBA, REDES } from '@/lib/redes';
import { alvo, cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';

/** Convite para as redes. São links comuns: abrem no navegador ou no aplicativo da rede. */
export function SigaOMaluvya() {
  return (
    <View style={styles.bloco} testID="siga">
      <Text style={styles.titulo} accessibilityRole="header">
        {t('Siga o Maluvya')}
      </Text>
      <Text style={styles.texto}>{t('Posturas e dicas também em {arroba}.', { arroba: ARROBA })}</Text>
      <LinksDasRedes />
    </View>
  );
}

export function LinksDasRedes() {
  return (
    <View style={styles.linha}>
      {REDES.map((r) => (
        <Link
          key={r.chave}
          testID={`rede-${r.chave}`}
          href={r.url}
          target="_blank"
          rel="noopener noreferrer"
          style={styles.rede}
          accessibilityLabel={t('{rede}: abre {arroba}', { rede: r.nome, arroba: ARROBA })}
        >
          {r.nome}
        </Link>
      ))}
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 10 },
  titulo: { fontFamily: fonte.nome, fontSize: tam.sub, color: cor.contorno },
  texto: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2 },
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rede: {
    minHeight: alvo,
    lineHeight: alvo - traco * 2,
    paddingHorizontal: 20,
    borderRadius: raio.chip,
    borderWidth: traco,
    borderColor: cor.borda,
    backgroundColor: cor.folha,
    fontFamily: fonte.semi,
    fontSize: tam.peq,
    color: cor.contorno,
    textAlign: 'center',
  },
}));
