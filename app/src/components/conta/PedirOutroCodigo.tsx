import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Aviso, Link } from '@/components/conta/Formulario';
import { MENSAGEM_ERRO } from '@/lib/conta/mensagens';
import type { Resultado } from '@/lib/conta/tipos';
import { cor, fonte, tam, criarEstilos } from '@/theme/tokens';
import { t } from '@/lib/idioma';

/** Mesmo intervalo do max_frequency do Auth (supabase/config.jsonc). */
const ESPERA = 60;

export function PedirOutroCodigo({ pedir }: { pedir: () => Promise<Resultado> }) {
  const [espera, setEspera] = useState(ESPERA);
  const [aviso, setAviso] = useState<{ texto: string; tipo: 'erro' | 'info' } | null>(null);

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  async function enviar() {
    setAviso(null);
    setEspera(ESPERA);
    const r = await pedir();
    setAviso(
      r.ok
        ? { texto: t('Pedido feito. Se o e-mail estiver certo, um novo código chega em instantes.'), tipo: 'info' }
        : { texto: t(MENSAGEM_ERRO[r.erro]), tipo: 'erro' },
    );
  }

  return (
    <View style={styles.bloco}>
      {aviso ? <Aviso texto={aviso.texto} tipo={aviso.tipo} /> : null}
      {espera > 0 ? (
        <Text style={styles.espera}>{t('Pedir outro código em {espera} s', { espera })}</Text>
      ) : (
        <Link testID="reenviar" rotulo={t('Pedir outro código')} onPress={enviar} />
      )}
    </View>
  );
}

const styles = criarEstilos(() => ({
  bloco: { gap: 12 },
  espera: { fontFamily: fonte.texto, fontSize: tam.peq, color: cor.tinta2, textAlign: 'center' },
}));
