import type { Sequencia } from '@maluvya/contrato';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Aviso, Botao, Link } from '@/components/conta/Formulario';
import { compartilhar, enderecoNoSite } from '@/lib/compartilhar';
import { useEnvio } from '@/lib/conta/useEnvio';
import { usePapel } from '@/lib/conta/usePapel';
import { useSequencias } from '@/lib/sequencias/SequenciasProvider';
import { cor, criarEstilos, fonte, tam } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** Quem ensina manda a sequência só para quem quiser, sem publicar para todos. */
export function LinkDaSequencia({ sequencia: s }: { sequencia: Sequencia }) {
  const { mudarLink } = useSequencias();
  const { ensina } = usePapel();
  const { aviso, ocupado, enviar } = useEnvio();
  const [recado, setRecado] = useState<string | null>(null);
  const endereco = s.link && enderecoNoSite(`/compartilhada?codigo=${s.link}`);
  // Quem deixou de ser professor ainda pode desligar o que tinha ligado.
  if (!ensina && !s.link) return null;
  return (
    <View style={styles.bloco}>
      {aviso ? <Aviso texto={aviso} /> : null}
      {s.link ? (
        <>
          <Text style={styles.texto}>
            {t(
              'Quem tiver o link e uma conta vê esta sequência, com o seu nome. Ela não aparece para mais ninguém, e o que você mudar aqui muda lá.',
            )}
          </Text>
          {recado ? <Aviso tipo="info" texto={recado} /> : null}
          {endereco && ensina ? (
            <Botao
              testID="enviar-link"
              secundario
              rotulo={t('Enviar o link')}
              onPress={async () => setRecado(await compartilhar(s.nome, endereco))}
            />
          ) : null}
          <Link
            testID="desligar-link"
            rotulo={t('Desligar o link')}
            onPress={() => {
              setRecado(null);
              if (!ocupado) void enviar(() => mudarLink(s.id, false));
            }}
          />
        </>
      ) : (
        <Botao
          testID="ligar-link"
          secundario
          rotulo={t('Criar um link para enviar')}
          ocupado={ocupado}
          onPress={() => void enviar(() => mudarLink(s.id, true))}
        />
      )}
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 10, marginBottom: 14 },
  texto: { fontFamily: fonte.texto, fontSize: tam.peq, lineHeight: 22, color: cor.tinta2 },
}));
