import { resumoDaSequencia } from '@maluvya/content';
import { router, useLocalSearchParams } from 'expo-router';
import type { Metadata } from 'expo-router/server';
import { Text, View } from 'react-native';
import { Botao, TelaConta } from '@/components/conta/Formulario';
import { Autor } from '@/components/sequencias/Autor';
import { ComCompartilhada } from '@/components/sequencias/ComCompartilhada';
import { ListaItens } from '@/components/sequencias/ListaItens';
import { SalvarCopia } from '@/components/sequencias/SalvarCopia';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';
import { foraDosBuscadores } from '@/lib/site';
import { t } from '@/lib/idioma';

export const generateMetadata = (): Metadata => foraDosBuscadores('Sequência recebida');

/** Sequência recebida de um professor: `/compartilhada?codigo=`. */
export default function VerCompartilhada() {
  const { codigo } = useLocalSearchParams<{ codigo?: string }>();
  return (
    <>
      <ComCompartilhada codigo={codigo}>
        {(s) => (
          <TelaConta
            titulo={s.nome}
            pagina={t('Sequência recebida')}
            apoio={t('Alguém que ensina no Maluvya enviou esta sequência para você.')}
          >
            <View>
              <Text testID="compartilhada-resumo" style={styles.resumo}>
                {resumoDaSequencia(s.itens, s.descanso, t)}
              </Text>
              <Autor nome={s.autor} perfil={s.autorPerfil} />
            </View>
            <Botao
              testID="iniciar"
              rotulo={t('Iniciar')}
              onPress={() => router.push({ pathname: '/sequencia/praticar', params: { codigo: codigo ?? '' } })}
            />
            <SalvarCopia sequencia={s} />
            <ListaItens itens={s.itens} />
          </TelaConta>
        )}
      </ComCompartilhada>
    </>
  );
}

const styles = criarEstilos(() => ({
  resumo: { fontFamily: fonte.semi, fontSize: tam.corpo, lineHeight: 24, color: cor.tinta2 },
}));
