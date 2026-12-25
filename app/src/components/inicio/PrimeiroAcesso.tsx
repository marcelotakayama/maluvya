import type { Preferencias } from '@maluvya/contrato';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Aviso, Botao, Link } from '@/components/conta/Formulario';
import { PERGUNTAS, Responder } from '@/components/inicio/Perguntas';
import { useConta } from '@/lib/conta/ContaProvider';
import { useEnvio } from '@/lib/conta/useEnvio';
import { cor, criarEstilos, fonte, raio, tam, traco } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** Até três perguntas, uma por vez, todas opcionais. Aparecem só até a pessoa responder ou pular. */
export function PrimeiroAcesso() {
  const { mudarPreferencias } = useConta();
  const { aviso, ocupado, enviar } = useEnvio();
  const [n, setN] = useState(0);
  const [respostas, setRespostas] = useState<Preferencias>({});
  const ultima = n === PERGUNTAS.length - 1;
  const terminar = () => enviar(() => mudarPreferencias({ ...respostas, perguntas: true }));
  return (
    <View style={styles.cartao} testID="primeiro-acesso">
      <Text style={styles.passo}>
        {t('Para ajustar o início ao que você procura · {n} de {total}', { n: n + 1, total: PERGUNTAS.length })}
      </Text>
      <Responder pergunta={PERGUNTAS[n]!} respostas={respostas} onMudar={(p) => setRespostas((r) => ({ ...r, ...p }))} />
      {aviso ? <Aviso texto={aviso} /> : null}
      <Botao
        testID="pergunta-seguir"
        rotulo={ultima ? t('Pronto') : t('Continuar')}
        ocupado={ocupado}
        onPress={() => (ultima ? void terminar() : setN(n + 1))}
      />
      <Link testID="pular-perguntas" rotulo={t('Pular as perguntas')} onPress={() => void terminar()} />
    </View>
  );
}

const styles = criarEstilos(() => ({
  cartao: { padding: 18, gap: 16, borderRadius: raio.bloco, borderWidth: traco, borderColor: cor.borda, backgroundColor: cor.folha },
  passo: { fontFamily: fonte.semi, fontSize: tam.mini, color: cor.tinta2 },
}));
