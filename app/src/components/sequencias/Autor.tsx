import { router } from 'expo-router';
import { Text } from 'react-native';
import { Link } from '@/components/conta/Formulario';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** Quem fez a sequência, com o perfil da pessoa quando ela tem um. */
export function Autor({ nome, perfil }: { nome: string | null; perfil: string | null }) {
  if (!perfil) return <Text style={styles.txt}>{t('Por {autor}', { autor: nome ?? 'Maluvya' })}</Text>;
  return (
    <Link
      testID="autor"
      alinhado
      rotulo={t('Por {autor}', { autor: nome ?? 'Maluvya' })}
      onPress={() => router.push({ pathname: '/perfil', params: { id: perfil } })}
    />
  );
}

const styles = criarEstilos(() => ({ txt: { fontFamily: fonte.semi, fontSize: tam.peq, color: cor.tinta2 } }));
